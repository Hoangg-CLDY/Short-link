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

# @app.post("/api/auth/oauth")
# def oauth_login(payload: schemas.OAuthLoginPayload, db: Session = Depends(get_db)):
#     email = payload.email.strip().lower()
#     if not email:
#         raise HTTPException(status_code=400, detail="Email không hợp lệ!")
# 
#     user = db.query(models.User).filter(models.User.email == email).first()
#     
#     if not user:
#         hashed_pwd = utils.hash_password(utils.generate_short_code())
#         user = models.User(email=email, password_hash=hashed_pwd)
#         if hasattr(models.User, 'username'):
#             username_part = email.split("@")[0]
#             existing_user = db.query(models.User).filter(models.User.username == username_part).first()
#             if existing_user:
#                 username_part = f"{username_part}_{utils.generate_short_code()[:4]}"
#             setattr(user, 'username', username_part)
#         
#         db.add(user)
#         db.commit()
#         db.refresh(user)
#         message = "Đăng ký và đăng nhập thành công bằng tài khoản mạng xã hội!"
#     else:
#         message = "Đăng nhập thành công bằng tài khoản mạng xã hội!"
# 
#     user_email = user.email if hasattr(user, 'email') else email
#     
#     access_token = utils.create_access_token(
#         data={"user_id": user.id, "email": user_email, "role": "member"}
#     )
#     
#     return {
#         "status": "success",
#         "message": message,
#         "access_token": access_token,
#         "token_type": "bearer"
#     }

@app.post("/api/auth/forgot")
def forgot_password(payload: schemas.ForgotPassword, db: Session = Depends(get_db)):
    user = db.query(models.User).filter(models.User.email == payload.email).first()
    if not user:
        return {"status": "success", "message": "Nếu tài khoản tồn tại, mã OTP đặt lại mật khẩu đã được gửi."}

    # Sinh mã OTP gồm 6 chữ số ngẫu nhiên
    import random
    otp = f"{random.randint(100000, 999999)}"
    
    # Lưu OTP và thời gian hết hạn (5 phút) vào DB
    user.reset_otp = otp
    user.reset_otp_expires_at = datetime.utcnow() + timedelta(minutes=5)
    db.commit()

    email_sent = True
    error_msg = ""
    try:
        email_body = (
            f"Xin chào,\n\n"
            f"Chúng tôi đã nhận được yêu cầu đặt lại mật khẩu cho tài khoản này.\n"
            f"Mã OTP xác thực đặt lại mật khẩu của bạn là:\n\n"
            f"          {otp}\n\n"
            f"Mã OTP này có hiệu lực trong vòng 5 phút.\n"
            f"Nếu bạn không yêu cầu, vui lòng bỏ qua email này.\n\n"
            f"Trân trọng,\nSLinkTrack Team"
        )
        utils.send_email(
            subject="[SLinkTrack] Mã OTP đặt lại mật khẩu",
            body=email_body,
            to_email=user.email
        )
    except Exception as err:
        email_sent = False
        error_msg = str(err)
        print(f"SMTP Error occurred (OTP generated: {otp}): {err}")

    if email_sent:
        response = {"status": "success", "message": "Đã gửi mã OTP đặt lại mật khẩu. Vui lòng kiểm tra hộp thư."}
    else:
        response = {
            "status": "success", 
            "message": f"Đã tạo OTP thành công nhưng không thể gửi email do lỗi SMTP. Dùng mã OTP: {otp} để đặt lại mật khẩu."
        }
    
    # Luôn luôn trả về OTP trong payload phản hồi để hỗ trợ môi trường chạy thử (dev/test)
    response["otp"] = otp
    return response


@app.post("/api/auth/reset")
def reset_password(payload: schemas.ResetPassword, db: Session = Depends(get_db)):
    user = db.query(models.User).filter(models.User.email == payload.email).first()
    if not user:
        raise HTTPException(status_code=404, detail="Người dùng không tồn tại")

    if not user.reset_otp or user.reset_otp != payload.otp:
        raise HTTPException(status_code=400, detail="Mã OTP không chính xác")

    if user.reset_otp_expires_at and user.reset_otp_expires_at < datetime.utcnow():
        raise HTTPException(status_code=400, detail="Mã OTP đã hết hạn (chỉ có hiệu lực trong 5 phút)")

    user.password_hash = utils.hash_password(payload.new_password)
    user.reset_otp = None
    user.reset_otp_expires_at = None
    db.commit()
    return {"status": "success", "message": "Mật khẩu đã được cập nhật thành công."}

# --- API TẠO ĐƯỜNG DẪN RÚT GỌN MỚI ---
@app.post("/api/shorten")
def shorten_url(payload: schemas.ShortenRequest, current_user: Optional[models.User] = Depends(get_current_user_optional), db: Session = Depends(get_db)):
    if payload.alias:
        existing = db.query(models.Link).filter(models.Link.short_code == payload.alias).first()
        if existing:
            raise HTTPException(status_code=400, detail="Alias/Hậu tố tùy chỉnh này đã được sử dụng!")
        short_code = payload.alias
    else:
        while True:
            short_code = utils.generate_short_code()
            existing = db.query(models.Link).filter(models.Link.short_code == short_code).first()
            if not existing:
                break

    domain_id = None
    final_domain_name = None
    if getattr(payload, 'domain_id', None):
        selected_domain = db.query(models.Domain).filter(models.Domain.id == payload.domain_id).first()
        if not selected_domain:
            raise HTTPException(status_code=404, detail="Domain tùy chỉnh không tồn tại!")
        domain_id = selected_domain.id
        final_domain_name = selected_domain.domain_name
    elif getattr(payload, 'domain', None):
        domain_name = payload.domain.strip()
        if domain_name.startswith("http://") or domain_name.startswith("https://"):
            domain_name = domain_name.split("://", 1)[1]
        domain_name = domain_name.rstrip("/")
        if domain_name:
            selected_domain = db.query(models.Domain).filter(models.Domain.domain_name == domain_name).first()
            if not selected_domain:
                selected_domain = models.Domain(domain_name=domain_name, workspace_id=payload.workspace_id if getattr(payload, 'workspace_id', None) else None)
                db.add(selected_domain)
                db.commit()
                db.refresh(selected_domain)
            domain_id = selected_domain.id
            final_domain_name = selected_domain.domain_name

    params_value = payload.params.strip() if getattr(payload, 'params', None) else None
    if params_value == "":
        params_value = None

    link_pwd_hash = None
    if getattr(payload, 'password', None) and payload.password.strip():
        link_pwd_hash = utils.hash_password(payload.password.strip())

    new_link = models.Link(
        original_url=payload.url,
        name=payload.name.strip() if getattr(payload, 'name', None) else None,
        short_code=short_code,
        domain_id=domain_id,
        workspace_id=payload.workspace_id if getattr(payload, 'workspace_id', None) else None,
        user_id=current_user.id if current_user else None,
        params=params_value,
        expired_at=payload.expired_at,
        password_hash=link_pwd_hash,
        status="active"
    )
    db.add(new_link)
    db.commit()
    db.refresh(new_link)

    short_url = f"https://{final_domain_name}/{short_code}" if final_domain_name else f"http://localhost:8000/{short_code}"
    return {
        "status": "success",
        "message": "Tạo liên kết rút gọn thành công!",
        "short_code": short_code,
        "name": new_link.name,
        "short_url": short_url
    }

# --- API TỰ ĐỘNG XUẤX FILE ẢNH QR CODE ĐỘNG ---
@app.get("/api/qrcode/{short_code}")
def get_qr_code(short_code: str, db: Session = Depends(get_db)):
    link = db.query(models.Link).filter(models.Link.short_code == short_code).first()
    if not link:
        raise HTTPException(status_code=404, detail="Không tìm thấy đường dẫn tương ứng để tạo QR!")
        
    qr_stream = utils.generate_qrcode_stream(short_code)
    return StreamingResponse(qr_stream, media_type="image/png")
