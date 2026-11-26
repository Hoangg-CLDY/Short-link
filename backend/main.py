from fastapi import FastAPI, Depends, HTTPException, status, Form, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse, RedirectResponse, HTMLResponse
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.orm import Session
from sqlalchemy import func, or_, text
from sqlalchemy.exc import OperationalError
from datetime import datetime, timedelta
from typing import Optional
from user_agents import parse
import jwt
import csv
import io

import models, schemas, utils
from database import engine, get_db, SessionLocal

# Tự động khởi tạo cấu trúc bảng trong cơ sở dữ liệu SQLite nếu chưa có
models.Base.metadata.create_all(bind=engine)
for alter_sql in [
    "ALTER TABLE links ADD COLUMN params TEXT",
    "ALTER TABLE links ADD COLUMN name TEXT"
]:
    try:
        with engine.connect() as conn:
            conn.execute(text(alter_sql))
    except OperationalError:
        pass

# Tự động khởi tạo tài khoản Admin cố định
db_init = SessionLocal()
try:
    admin_email = "adminslt@gmail.com"
    admin_user = db_init.query(models.User).filter(models.User.email == admin_email).first()
    if not admin_user:
        hashed_pwd = utils.hash_password("123456")
        new_admin = models.User(
            email=admin_email,
            password_hash=hashed_pwd,
            role="admin"
        )
        if hasattr(models.User, 'username'):
            setattr(new_admin, 'username', 'admin_slt')
        db_init.add(new_admin)
        db_init.commit()
        print("Tài khoản Admin cố định đã được tạo thành công!")
finally:
    db_init.close()

app = FastAPI(title="Hệ thống Shortlink & Analytics nâng cao")

# --- CẤU HÌNH CỦA CỔNG BẢO MẬT CORS CHUẨN ---
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], # Cho phép Frontend kết nối thoải mái từ mọi cổng mạng local
    allow_credentials=True,
    allow_methods=["*"], 
    allow_headers=["*"], 
)

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/auth/token")

def get_current_user(token: str = Depends(oauth2_scheme), db: Session = Depends(get_db)):
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Phiên đăng nhập không hợp lệ hoặc đã hết hạn!",
        headers={"WWW-Authenticate": "Bearer"},
    )
    try:
        print(f"Token: {token}")
        payload = jwt.decode(token, utils.SECRET_KEY, algorithms=[utils.ALGORITHM])
        print(f"Payload: {payload}")
        user_id: int = payload.get("user_id")
        print(f"User ID: {user_id}")
        if user_id is None:
            raise credentials_exception
        
        user = db.query(models.User).filter(models.User.id == user_id).first()
        print(f"User: {user}")
        if user is None:
            raise credentials_exception
        return user
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token đã hết hạn, vui lòng đăng nhập lại")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Token không hợp lệ")
    except Exception as e:
        print(e)
        raise credentials_exception
    
def get_current_user_optional(request: Request, db: Session = Depends(get_db)):
    auth_header = request.headers.get("Authorization")
    if not auth_header:
        return None
    try:
        scheme, token = auth_header.split(" ", 1)
        if scheme.lower() != "bearer":
            return None
        payload = jwt.decode(token, utils.SECRET_KEY, algorithms=[utils.ALGORITHM])
        user_id: int = payload.get("user_id")
        if user_id is None:
            return None
        return db.query(models.User).filter(models.User.id == user_id).first()
    except Exception:
        return None

@app.get("/")
def read_root():
    return {"message": "Backend đã sẵn sàng cho các API chức năng!"}

# --- API ĐĂNG KÝ TÀI KHOẢN (Fix ATTRIBUTE) ---
@app.post("/api/auth/register", status_code=status.HTTP_201_CREATED)
def register(payload: schemas.UserRegister, db: Session = Depends(get_db)):
    email_clean = payload.email.strip().lower()
    if email_clean.startswith("admin"):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Không được phép đăng ký tài khoản admin!")

    # Kiểm tra an toàn: Nếu bảng User có trường username thì lọc theo username, ngược lại lọc theo email
    if hasattr(models.User, 'username'):
        existing_username = db.query(models.User).filter(models.User.username == payload.username).first()
        if existing_username:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Tên tài khoản này đã được đăng ký sử dụng!")
    
    existing_user = db.query(models.User).filter(models.User.email == payload.email).first()
    if existing_user:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Email này đã được đăng ký sử dụng!")
    
    hashed_pwd = utils.hash_password(payload.password)
    
    new_user = models.User(email=payload.email, password_hash=hashed_pwd, role="member")
    if hasattr(models.User, 'username'):
        setattr(new_user, 'username', payload.username)

    db.add(new_user)
    db.commit()
    db.refresh(new_user)
    return {"status": "success", "message": "Đăng ký tài khoản thành công!", "user_id": new_user.id}

# --- API ĐĂNG NHẬP (Fix ATTRIBUTE) ---
@app.post("/api/auth/token")
def login(username: str = Form(...), password: str = Form(...), db: Session = Depends(get_db)):
    # Tìm kiếm linh hoạt: nếu model có `username` thì dò cả `username` hoặc `email`.
    # Nếu model không có `username`, dò theo `email`.
    if hasattr(models.User, 'username'):
        user = db.query(models.User).filter(or_(models.User.username == username, models.User.email == username)).first()
    else:
        user = db.query(models.User).filter(models.User.email == username).first()
        
    if not user:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Tài khoản này không tồn tại!")
    
    is_password_correct = utils.verify_password(password, user.password_hash)
    if not is_password_correct:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Mật khẩu không chính xác!")
    
    user_email = user.email if hasattr(user, 'email') else ""
    user_username = user.username if hasattr(user, 'username') else username
    
    access_token = utils.create_access_token(
        data={"user_id": user.id, "email": user_email, "role": user.role if hasattr(user, 'role') else "user"}
    )
    print(f"Generated Token: {access_token}")
    return {
        "status": "success",
        "message": "Đăng nhập thành công!",
        "access_token": access_token,
        "token_type": "bearer",
        "role": user.role if hasattr(user, 'role') else "member"
    }
