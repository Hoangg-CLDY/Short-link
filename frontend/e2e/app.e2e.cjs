// Kiểm thử giao diện từ đầu tới cuối (Playwright), chạy ngầm trên trình duyệt.
//
// Cần backend chạy với dữ liệu mẫu và chế độ phát triển:
//   cd backend
//   $env:SEED_DEMO="true"; $env:SEND_RESET_LINK_IN_RESPONSE="true"   (PowerShell)
//   uvicorn main:app --port 8000
// và frontend:  cd frontend && npm run dev
// Rồi chạy:     npm run e2e
//
// Biến môi trường (đều có mặc định): E2E_APP, E2E_API, E2E_ADMIN_EMAIL,
// E2E_ADMIN_PASSWORD, E2E_DEMO_PASSWORD, E2E_BROWSER (msedge | chrome | chromium).
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');

const APP = process.env.E2E_APP || 'http://localhost:5173';
const API = process.env.E2E_API || 'http://localhost:8000';
const API_HOST = API.replace(/^https?:\/\//, '');
const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL || 'adminslt@gmail.com';
const ADMIN_PASSWORD = process.env.E2E_ADMIN_PASSWORD || '123456';
const DEMO_PASSWORD = process.env.E2E_DEMO_PASSWORD || 'demo12345';
const BROWSER = process.env.E2E_BROWSER || (process.platform === 'win32' ? 'msedge' : 'chromium');
const OUT = path.join(__dirname, 'output');
const tag = Date.now().toString().slice(-5);
const results = [];
let current = null;
let shotNo = 0;
const errors = [];

async function step(name, fn) {
  try {
    await fn();
    results.push(['PASS', name]);
    console.log('PASS', name);
  } catch (e) {
    results.push(['FAIL', name]);
    console.log('FAIL', name, '::', e.message.split('\n')[0]);
    if (current) {
      fs.mkdirSync(OUT, { recursive: true });
      await current.screenshot({ path: path.join(OUT, `fail-${++shotNo}.png`) }).catch(() => {});
    }
  }
}
const expect = (cond, msg) => {
  if (!cond) throw new Error(msg);
};

async function ctxPage(browser, viewport = { width: 1440, height: 900 }) {
  const ctx = await browser.newContext({ viewport });
  const page = await ctx.newPage();
  page.setDefaultTimeout(10000);
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  current = page;
  return { ctx, page };
}

async function login(page, email, pw) {
  await page.goto(`${APP}/login`);
  await page.getByLabel('Email').fill(email);
  await page.getByLabel(/^Mật khẩu$/).fill(pw);
  await page.getByRole('button', { name: /^Đăng nhập$/ }).click();
  await page.waitForURL(/\/app/);
}

const toast = (page, text) => page.locator('[role=status]').getByText(text).first().waitFor();

(async () => {
  const browser = await chromium.launch(BROWSER === 'chromium' ? { headless: true } : { channel: BROWSER, headless: true });
  let { ctx, page } = await ctxPage(browser);
  const email = `e2e${tag}@example.com`;
  const alias = `e2e${tag}`;

  // ---------------- khách
  await step('Khách rút gọn liên kết ngay trên trang chủ', async () => {
    await page.goto(APP);
    await page.getByLabel('Liên kết dài').fill('example.com/khach');
    await page.getByRole('button', { name: 'Rút gọn' }).click();
    await page.getByText('Liên kết rút gọn', { exact: true }).waitFor();
    const short = await page.locator(`a[href^="${API}/"]`).first().getAttribute('href');
    const r = await page.request.get(short, { maxRedirects: 0 });
    expect(r.status() === 307 && r.headers().location === 'https://example.com/khach', `redirect ${r.status()} ${r.headers().location}`);
  });
  await step('Khách đặt đuôi tùy chỉnh', async () => {
    await page.getByRole('button', { name: /Tùy chỉnh đuôi liên kết/ }).click();
    await page.getByLabel('Đuôi tùy chỉnh').fill(`khach${tag}`);
    await page.getByLabel('Liên kết dài').fill('https://example.com/khach-2');
    await page.getByRole('button', { name: 'Rút gọn' }).click();
    await page.getByText(`${API_HOST}/khach${tag}`).first().waitFor();
  });
  await step('Lịch sử liên kết gần đây trên thiết bị', async () => {
    await page.getByText('Liên kết gần đây trên thiết bị này').waitFor();
    expect((await page.evaluate(() => JSON.parse(localStorage.getItem('recentLinks')).length)) === 2, 'recentLinks != 2');
  });
  await step('Báo lỗi khi liên kết không hợp lệ', async () => {
    await page.getByLabel('Liên kết dài').fill('khong phai link');
    await page.getByRole('button', { name: 'Rút gọn' }).click();
    await page.getByRole('alert').getByText(/không hợp lệ/).waitFor();
  });
  await step('Đổi ngôn ngữ sang tiếng Anh và giữ sau khi tải lại', async () => {
    await page.getByRole('button', { name: 'Switch to English' }).click();
    await page.getByRole('heading', { name: 'Shorten your link' }).waitFor();
    await page.reload();
    await page.getByRole('heading', { name: 'Shorten your link' }).waitFor();
    await page.getByRole('button', { name: 'Chuyển sang tiếng Việt' }).click();
  });
  await step('Đổi giao diện sáng/tối và giữ sau khi tải lại', async () => {
    const before = await page.evaluate(() => document.documentElement.dataset.theme);
    await page.getByRole('button', { name: /Chuyển sang giao diện/ }).first().click();
    await page.waitForTimeout(400);
    const after = await page.evaluate(() => document.documentElement.dataset.theme);
    expect(before !== after, `theme unchanged (${before})`);
    await page.reload();
    expect((await page.evaluate(() => document.documentElement.dataset.theme)) === after, 'theme not kept');
  });
  await step('Trang /app chuyển về đăng nhập khi chưa đăng nhập', async () => {
    await page.goto(`${APP}/app/links`);
    await page.waitForURL(/\/login\?next=/);
  });
  await step('Trang không tồn tại hiện 404', async () => {
    await page.goto(`${APP}/khong-co-trang-nay`);
    await page.getByText('Không tìm thấy trang').waitFor();
  });

  // ---------------- tài khoản
  await step('Đăng ký: kiểm tra dữ liệu nhập', async () => {
    await page.goto(`${APP}/register`);
    await page.getByLabel('Email').fill('sai-email');
    await page.getByLabel(/^Mật khẩu$/).fill('123');
    await page.getByLabel('Nhập lại mật khẩu').fill('456');
    await page.getByRole('button', { name: 'Tạo tài khoản' }).click();
    await page.getByText('Email không hợp lệ.').waitFor();
    await page.getByText('Mật khẩu cần ít nhất 6 ký tự.').waitFor();
    await page.getByText('Mật khẩu nhập lại không khớp.').waitFor();
  });
  await step('Đăng ký tài khoản mới', async () => {
    await page.getByLabel('Email').fill(email);
    await page.getByLabel(/^Mật khẩu$/).fill('matkhau123');
    await page.getByLabel('Nhập lại mật khẩu').fill('matkhau123');
    await page.getByRole('button', { name: 'Tạo tài khoản' }).click();
    await page.waitForURL(/\/login\?email=/);
    expect((await page.getByLabel('Email').inputValue()) === email, 'email not prefilled');
  });
  await step('Đăng nhập sai mật khẩu báo lỗi', async () => {
    await page.getByLabel(/^Mật khẩu$/).fill('sai');
    await page.getByRole('button', { name: /^Đăng nhập$/ }).click();
    await page.getByRole('alert').getByText('Email hoặc mật khẩu không chính xác!').waitFor();
  });
  await step('Quên mật khẩu: nhận mã, đổi mật khẩu', async () => {
    await page.goto(`${APP}/forgot`);
    await page.getByLabel('Email').fill(email);
    await page.getByRole('button', { name: 'Gửi mã OTP' }).click();
    await page.getByLabel('Mã OTP').waitFor();
    expect(/^\d{6}$/.test(await page.getByLabel('Mã OTP').inputValue()), 'OTP not filled (dev mode)');
    await page.getByLabel('Mật khẩu mới').fill('matkhaumoi');
    await page.getByLabel('Nhập lại mật khẩu').fill('matkhaumoi');
    await page.getByRole('button', { name: 'Đổi mật khẩu' }).click();
    await page.waitForURL(/\/login/);
  });
  await step('Đăng nhập bằng mật khẩu mới', async () => {
    await page.getByLabel(/^Mật khẩu$/).fill('matkhaumoi');
    await page.getByRole('button', { name: /^Đăng nhập$/ }).click();
    await page.waitForURL(/\/app$/);
    await page.getByText('Chưa có liên kết nào').waitFor();
  });

  // ---------------- liên kết
  await step('Tạo liên kết từ thanh trên cùng, có đuôi + tham số + hạn chạy', async () => {
    await page.getByRole('button', { name: 'Tạo liên kết' }).first().click();
    await page.getByLabel('Liên kết gốc', { exact: true }).fill('https://example.com/e2e?x=1');
    await page.getByLabel('Tên hiển thị', { exact: true }).fill('Kiểm thử E2E');
    await page.getByLabel('Đuôi tùy chỉnh', { exact: true }).fill(alias);
    await page.getByRole('button', { name: /Tùy chọn nâng cao/ }).click();
    await page.getByLabel('Tham số gắn thêm').fill('utm_source=e2e');
    await page.getByLabel('Ngày hết hạn').fill('2027-06-30T12:00');
    await page.locator('form#create-link').getByRole('button', { name: 'Tạo liên kết' }).click();
    await page.getByRole('dialog').getByText(`${API}/${alias}`).waitFor();
    const r = await page.request.get(`${API}/${alias}`, { maxRedirects: 0 });
    expect(r.headers().location === 'https://example.com/e2e?x=1&utm_source=e2e', `location ${r.headers().location}`);
  });
  await step('Từ hộp thoại thành công mở trang thống kê', async () => {
    await page.getByRole('button', { name: 'Xem thống kê' }).click();
    await page.waitForURL(new RegExp(`/app/links/${alias}$`));
    await page.getByRole('heading', { name: 'Kiểm thử E2E' }).waitFor();
    await page.getByText('Hết hạn').first().waitFor();
  });
  await step('Thống kê ghi nhận lượt click vừa rồi', async () => {
    await page.reload();
    await page.getByText('Lượt click', { exact: true }).first().waitFor();
    await page.locator('table tbody tr').first().waitFor();
  });
  await step('Tải CSV', async () => {
    const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'CSV' }).click()]);
    expect(dl.suggestedFilename() === `clicks_${alias}.csv`, dl.suggestedFilename());
  });
  await step('Sửa ngày hết hạn (liên kết đang chạy)', async () => {
    await page.getByRole('button', { name: 'Sửa' }).click();
    await page.getByRole('dialog').getByLabel('Ngày hết hạn').fill('2027-12-31T08:30');
    await page.getByRole('dialog').getByRole('button', { name: 'Lưu' }).click();
    await toast(page, 'Đã cập nhật liên kết');
  });
  await step('Tạm dừng: khách không mở được; chạy lại: mở được', async () => {
    await page.getByRole('button', { name: 'Tạm dừng' }).click();
    await toast(page, 'Đã tạm dừng liên kết');
    expect((await page.request.get(`${API}/${alias}`, { maxRedirects: 0 })).status() === 404, 'paused link still redirects');
    await page.getByRole('button', { name: 'Chạy lại' }).click();
    await toast(page, 'Liên kết đã chạy lại');
    expect((await page.request.get(`${API}/${alias}`, { maxRedirects: 0 })).status() === 307, 'resumed link not redirecting');
  });
  await step('Trang Liên kết: tìm kiếm và lọc trạng thái', async () => {
    await page.goto(`${APP}/app/links`);
    await page.getByText('Kiểm thử E2E').waitFor();
    await page.getByPlaceholder(/Tìm theo tên/).fill('khong-co-gi');
    await page.getByText('Không tìm thấy kết quả').waitFor();
    await page.getByPlaceholder(/Tìm theo tên/).fill('');
    await page.getByRole('tab', { name: /Tạm dừng/ }).click();
    await page.getByText('Không tìm thấy kết quả').waitFor();
    await page.getByRole('tab', { name: /Tất cả/ }).click();
  });
  await step('Xem và tải mã QR', async () => {
    await page.getByRole('button', { name: 'Mã QR' }).first().click();
    await page.getByRole('dialog').locator('img').waitFor();
    const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Tải ảnh PNG' }).click()]);
    expect(dl.suggestedFilename() === `qr-${alias}.png`, dl.suggestedFilename());
    await page.keyboard.press('Escape');
  });
  await step('Xóa liên kết đang chạy (có xác nhận)', async () => {
    await page.getByRole('button', { name: 'Xóa' }).first().click();
    await page.getByRole('dialog').getByText(/đang chạy/).waitFor();
    await page.getByRole('dialog').getByRole('button', { name: 'Xóa' }).click();
    await toast(page, 'Đã xóa liên kết');
    await page.getByText('Chưa có liên kết nào').waitFor();
  });

  // ---------------- nhóm
  const wsName = `Nhóm E2E ${tag}`;
  await step('Tạo nhóm và tự chuyển sang nhóm đó', async () => {
    await page.goto(`${APP}/app/workspaces`);
    await page.getByRole('button', { name: 'Tạo nhóm' }).first().click();
    await page.getByLabel('Tên nhóm').fill(wsName);
    await page.getByRole('dialog').getByRole('button', { name: 'Tạo nhóm' }).click();
    await toast(page, 'Đã tạo nhóm');
    await page.locator('header span', { hasText: wsName }).waitFor();
  });
  await step('Chủ nhóm đổi tên nhóm', async () => {
    await page.getByRole('button', { name: 'Đổi tên nhóm' }).first().click();
    await page.getByRole('dialog').getByLabel('Tên nhóm').fill(`${wsName} mới`);
    await page.getByRole('dialog').getByRole('button', { name: 'Lưu' }).click();
    await toast(page, 'Đã đổi tên nhóm');
    await page.getByRole('heading', { name: `${wsName} mới` }).waitFor();
    await page.getByRole('button', { name: 'Đổi tên nhóm' }).first().click();
    await page.getByRole('dialog').getByLabel('Tên nhóm').fill(wsName);
    await page.getByRole('dialog').getByRole('button', { name: 'Lưu' }).click();
    await toast(page, 'Đã đổi tên nhóm');
  });
  await step('Mời thành viên (Chỉ xem) rồi đổi sang Biên tập', async () => {
    await page.getByRole('button', { name: 'Thành viên' }).first().click();
    await page.getByLabel('Email người được mời').fill('member@example.com');
    await page.getByRole('button', { name: 'Mời' }).click();
    await toast(page, 'Đã mời thành viên');
    const sel = page.getByRole('dialog').locator('li', { hasText: 'member@example.com' }).locator('select');
    await sel.waitFor();
    expect((await sel.inputValue()) === 'viewer', 'not viewer');
    await sel.selectOption('editor');
    await toast(page, 'Đã đổi vai trò');
    await page.getByLabel('Email người được mời').fill('demo@example.com');
    await page.getByRole('button', { name: 'Mời' }).click();
    await toast(page, 'Đã mời thành viên');
    await page.keyboard.press('Escape');
  });
  await step('Tạo liên kết trong nhóm', async () => {
    await page.getByRole('button', { name: 'Tạo liên kết' }).first().click();
    await page.getByLabel('Liên kết gốc', { exact: true }).fill('https://example.com/nhom');
    await page.getByLabel('Tên hiển thị', { exact: true }).fill('Liên kết nhóm E2E');
    expect((await page.getByLabel('Lưu vào').locator('option:checked').innerText()) === wsName, 'workspace not preselected');
    await page.locator('form#create-link').getByRole('button', { name: 'Tạo liên kết' }).click();
    await page.getByRole('dialog').getByText('Đã tạo liên kết').waitFor();
    await page.keyboard.press('Escape');
    await page.goto(`${APP}/app/links`);
    await page.getByText('Liên kết nhóm E2E').waitFor();
  });
  await step('Thành viên (Biên tập) thấy nhóm ngay sau khi đăng nhập', async () => {
    const m = await ctxPage(browser);
    await login(m.page, 'member@example.com', DEMO_PASSWORD);
    await m.page.goto(`${APP}/app/workspaces`);
    await m.page.getByRole('heading', { name: wsName }).waitFor();
    await m.ctx.close();
  });
  await step('Thành viên khác rời nhóm', async () => {
    const m = await ctxPage(browser);
    await login(m.page, 'demo@example.com', DEMO_PASSWORD);
    await m.page.goto(`${APP}/app/workspaces`);
    await m.page.getByRole('heading', { name: wsName }).waitFor();
    // demo là chủ "Nhóm Marketing" nên chỉ có một nút Rời nhóm: của nhóm vừa được mời
    await m.page.getByRole('button', { name: 'Rời nhóm' }).first().click();
    await m.page.getByRole('dialog').getByRole('button', { name: 'Rời nhóm' }).click();
    await toast(m.page, 'Đã rời nhóm');
    await m.page.getByRole('heading', { name: wsName }).waitFor({ state: 'detached' });
    await m.ctx.close();
    current = page;
  });

  // ---------------- tổng quan
  await step('Tổng quan: đổi khoảng thời gian', async () => {
    await page.goto(`${APP}/app`);
    for (const p of ['Hôm nay', '30 ngày', 'Tất cả', '7 ngày']) {
      await page.getByRole('tab', { name: p }).click();
      await page.waitForTimeout(300);
    }
    await page.getByText('Lượt click theo ngày').waitFor();
  });
  await step('Đăng xuất', async () => {
    await page.getByRole('button', { name: 'Đăng xuất' }).click();
    await page.waitForURL(/\/login/);
  });
  await ctx.close();

  // ---------------- quản trị
  ({ ctx, page } = await ctxPage(browser));
  await step('Thành viên thường không vào được trang quản trị', async () => {
    await login(page, 'demo@example.com', DEMO_PASSWORD);
    await page.goto(`${APP}/app/admin`);
    await page.waitForURL(/\/app$/);
    expect((await page.getByRole('link', { name: 'Quản trị' }).count()) === 0, 'admin link visible');
    await page.getByRole('button', { name: 'Đăng xuất' }).click();
  });
  const staff = `nv${tag}@example.com`;
  await step('Admin: thêm, sửa, xóa người dùng', async () => {
    await login(page, ADMIN_EMAIL, ADMIN_PASSWORD);
    await page.getByRole('link', { name: 'Quản trị' }).click();
    await page.getByRole('button', { name: 'Thêm người dùng' }).click();
    await page.getByRole('dialog').getByLabel('Email').fill(staff);
    await page.getByRole('dialog').getByLabel('Mật khẩu').fill('nhanvien123');
    await page.getByRole('dialog').getByRole('button', { name: 'Lưu' }).click();
    await toast(page, 'Đã thêm người dùng');
    const row = page.locator('tr', { hasText: staff });
    await row.getByRole('button', { name: 'Sửa' }).click();
    await page.getByRole('dialog').getByLabel('Vai trò').selectOption('admin');
    await page.getByRole('dialog').getByRole('button', { name: 'Lưu' }).click();
    await toast(page, 'Đã lưu thay đổi');
    await row.getByText('Quản trị viên').waitFor();
    await row.getByRole('button', { name: 'Xóa' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Xóa' }).click();
    await toast(page, 'Đã xóa');
    await row.waitFor({ state: 'detached' });
  });
  await step('Admin: sửa tên liên kết và xóa nhóm', async () => {
    await page.getByRole('tab', { name: /Liên kết/ }).click();
    await page.getByPlaceholder('Tìm kiếm…').fill('sukien');
    await page.locator('tr', { hasText: '/sukien' }).getByRole('button', { name: 'Sửa' }).click();
    await page.getByRole('dialog').getByLabel('Tên hiển thị').fill('Đăng ký sự kiện (admin sửa)');
    await page.getByRole('dialog').getByRole('button', { name: 'Lưu' }).click();
    await toast(page, 'Đã lưu thay đổi');
    await page.getByText('Đăng ký sự kiện (admin sửa)').waitFor();
    await page.getByRole('tab', { name: /Nhóm/ }).click();
    const row = page.locator('tr', { hasText: wsName });
    await row.getByRole('button', { name: 'Xóa' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Xóa' }).click();
    await toast(page, 'Đã xóa');
    await row.waitFor({ state: 'detached' });
  });
  await ctx.close();

  // ---------------- liên kết không bao giờ chết (dữ liệu mẫu: /tin-cu trỏ tới trang đã đóng)
  ({ ctx, page } = await ctxPage(browser));
  await step('Khách mở liên kết có trang gốc đã chết: được đưa tới bản lưu', async () => {
    await page.goto(`${API}/tin-cu`);
    await page.getByRole('heading', { name: 'Trang gốc không còn truy cập được' }).waitFor();
    const href = await page.getByRole('link', { name: 'Xem bản lưu' }).getAttribute('href');
    expect(href.startsWith('https://web.archive.org/web/'), `archive href ${href}`);
    expect((await page.getByRole('link', { name: 'Vẫn thử mở trang gốc' }).getAttribute('href')) === 'https://www.google.com/reader/about/', 'original href');
  });
  await step('Chủ liên kết thấy cảnh báo, nhãn và thẻ bảo vệ liên kết', async () => {
    await login(page, 'demo@example.com', DEMO_PASSWORD);
    await page.getByText(/liên kết có trang gốc đã ngừng hoạt động/).waitFor();
    await page.goto(`${APP}/app/links`);
    await page.locator('li', { hasText: '/tin-cu' }).getByText('Đang dùng bản lưu').waitFor();
    await page.goto(`${APP}/app/links/tin-cu`);
    await page.getByText('Liên kết không bao giờ chết').waitFor();
    await page.getByText(/Trang gốc đã hỏng từ/).waitFor();
    await page.getByRole('link', { name: 'Xem trên Internet Archive' }).waitFor();
  });
  await step('Kiểm tra ngay liên kết còn sống', async () => {
    await page.goto(`${APP}/app/links/sukien`);
    await page.getByRole('button', { name: 'Kiểm tra ngay' }).click();
    await toast(page, 'Trang gốc đang hoạt động');
    await page.getByRole('heading', { name: 'Trang gốc đang hoạt động' }).waitFor();
  });
  await ctx.close();

  // ---------------- điện thoại
  ({ ctx, page } = await ctxPage(browser, { width: 390, height: 844 }));
  await step('Điện thoại: rút gọn trên trang chủ, mở menu ứng dụng', async () => {
    await page.goto(APP);
    const box = await page.getByLabel('Liên kết dài').boundingBox();
    expect(box.height >= 44, `input height ${box.height}`);
    await page.getByLabel('Liên kết dài').fill('https://example.com/dien-thoai');
    await page.getByRole('button', { name: 'Rút gọn' }).click();
    await page.getByText('Liên kết rút gọn', { exact: true }).waitFor();
    await login(page, 'demo@example.com', DEMO_PASSWORD);
    await page.getByRole('button', { name: 'Mở menu' }).click();
    await page.getByRole('link', { name: 'Nhóm' }).click();
    await page.waitForURL(/workspaces/);
  });
  await ctx.close();
  await browser.close();

  const fails = results.filter((r) => r[0] === 'FAIL').length;
  console.log(`\n${results.length - fails}/${results.length} steps passed`);
  const uniq = [...new Set(errors)].filter((e) => !/Failed to load resource: the server responded with a status of (400|401|403|404)/.test(e));
  console.log(uniq.length ? `CONSOLE ERRORS:\n${uniq.join('\n')}` : 'NO UNEXPECTED CONSOLE ERRORS');
  process.exitCode = fails || uniq.length ? 1 : 0;
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
