# Kiểm tra bản triển khai SLinkTrack (backend trên Render, frontend trên Vercel).
# Chạy trên Windows PowerShell 5.1 trở lên:
#   powershell -ExecutionPolicy Bypass -File scripts\check-deploy.ps1 -Api https://slinktrack-api.onrender.com -Web https://slinktrack.vercel.app
# Script tạo một liên kết thử rồi xóa đi; không thay đổi gì khác.
param(
    [Parameter(Mandatory = $true)][string]$Api,
    [Parameter(Mandatory = $true)][string]$Web,
    [string]$DemoEmail = "demo@example.com",
    [string]$DemoPassword = "demo12345"
)

$ErrorActionPreference = "Stop"
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$Api = $Api.TrimEnd("/")
$Web = $Web.TrimEnd("/")
$script:failed = 0

function Send-Request {
    param([string]$Url, [string]$Method = "GET", [hashtable]$Headers = @{}, [string]$Body = $null, [string]$ContentType = $null, [int]$TimeoutSec = 30)
    $req = [System.Net.HttpWebRequest]::Create($Url)
    $req.Method = $Method
    $req.AllowAutoRedirect = $false
    $req.Timeout = $TimeoutSec * 1000
    $req.UserAgent = "SLinkTrack-check-deploy"
    foreach ($k in $Headers.Keys) {
        if ($k -eq "Accept") { $req.Accept = $Headers[$k] } else { $req.Headers.Add($k, $Headers[$k]) }
    }
    if ($Body) {
        $req.ContentType = $ContentType
        $bytes = [Text.Encoding]::UTF8.GetBytes($Body)
        $req.ContentLength = $bytes.Length
        $stream = $req.GetRequestStream(); $stream.Write($bytes, 0, $bytes.Length); $stream.Close()
    }
    try { $resp = $req.GetResponse() } catch [System.Net.WebException] {
        if ($_.Exception.Response) { $resp = $_.Exception.Response } else { throw }
    }
    $reader = New-Object IO.StreamReader($resp.GetResponseStream(), [Text.Encoding]::UTF8)
    $text = $reader.ReadToEnd(); $reader.Close()
    $result = [pscustomobject]@{ Status = [int]$resp.StatusCode; Headers = $resp.Headers; Body = $text }
    $resp.Close()
    return $result
}

function Test-Step {
    param([string]$Name, [scriptblock]$Check, [string]$Fix)
    try {
        $detail = & $Check
        Write-Host ("[ĐẠT]  " + $Name) -ForegroundColor Green
        if ($detail) { Write-Host ("       " + $detail) -ForegroundColor DarkGray }
    } catch {
        $script:failed++
        Write-Host ("[HỎNG] " + $Name) -ForegroundColor Red
        Write-Host ("       " + $_.Exception.Message) -ForegroundColor Yellow
        if ($Fix) { Write-Host ("       Cách sửa: " + $Fix) -ForegroundColor Cyan }
    }
}

Write-Host ""
Write-Host "Backend : $Api"
Write-Host "Frontend: $Web"
Write-Host ""

# 1. Backend thức dậy (gói miễn phí của Render ngủ khi không có truy cập: lần đầu mất tới 1 phút)
Test-Step "Backend trả lời" {
    $deadline = (Get-Date).AddSeconds(120)
    while ($true) {
        try { $r = Send-Request "$Api/" -TimeoutSec 60; if ($r.Status -eq 200) { return "HTTP 200" } } catch { }
        if ((Get-Date) -gt $deadline) { throw "Không có phản hồi 200 sau 2 phút" }
        Write-Host "       Đang chờ backend khởi động..." -ForegroundColor DarkGray
        Start-Sleep -Seconds 10
    }
} "Mở Render Dashboard > slinktrack-api > Logs để xem lỗi build hoặc khởi động."

Test-Step "Tài liệu API (/docs)" {
    $r = Send-Request "$Api/docs"
    if ($r.Status -ne 200) { throw "HTTP $($r.Status)" }
}

# 2. Đăng nhập bằng tài khoản mẫu (SEED_DEMO=true)
$script:token = $null
Test-Step "Đăng nhập tài khoản mẫu $DemoEmail" {
    $body = "username=" + [uri]::EscapeDataString($DemoEmail) + "&password=" + [uri]::EscapeDataString($DemoPassword)
    $r = Send-Request "$Api/api/auth/token" -Method POST -Body $body -ContentType "application/x-www-form-urlencoded"
    if ($r.Status -ne 200) { throw "HTTP $($r.Status): $($r.Body)" }
    $script:token = ($r.Body | ConvertFrom-Json).access_token
} "Kiểm tra biến SEED_DEMO=true trên Render, rồi Manual Deploy lại."

# 3. Tạo liên kết, kiểm tra địa chỉ rút gọn và chuyển hướng
$script:code = $null
Test-Step "Tạo liên kết, địa chỉ rút gọn dùng đúng tên miền backend" {
    if (-not $script:token) { throw "Bỏ qua vì chưa đăng nhập được" }
    $r = Send-Request "$Api/api/shorten" -Method POST -Headers @{ Authorization = "Bearer $($script:token)" } -Body '{"url":"https://example.com/","name":"Kiem tra deploy"}' -ContentType "application/json"
    if ($r.Status -ne 200) { throw "HTTP $($r.Status): $($r.Body)" }
    $j = $r.Body | ConvertFrom-Json
    $script:code = $j.short_code
    if (-not $j.short_url.StartsWith($Api + "/")) { throw "Địa chỉ rút gọn là $($j.short_url), không bắt đầu bằng $Api" }
    return $j.short_url
} "Đặt PUBLIC_BASE_URL trên Render đúng bằng địa chỉ backend (https://..., không có / ở cuối)."

Test-Step "Mở liên kết rút gọn được chuyển hướng 307 tới trang gốc" {
    if (-not $script:code) { throw "Bỏ qua vì chưa tạo được liên kết" }
    $r = Send-Request "$Api/$($script:code)"
    if ($r.Status -ne 307) { throw "HTTP $($r.Status)" }
    return "Location: " + $r.Headers["Location"]
}

# 4. Liên kết không bao giờ chết (dữ liệu mẫu /tin-cu trỏ tới trang đã đóng)
Test-Step "Liên kết có trang gốc đã chết đưa khách tới bản lưu (/tin-cu)" {
    $r = Send-Request "$Api/tin-cu"
    if ($r.Status -ne 200 -or $r.Body -notmatch "Xem bản lưu") { throw "HTTP $($r.Status), không thấy nút Xem bản lưu" }
}

Test-Step "Trang báo lỗi cho khách trỏ về đúng frontend" {
    $r = Send-Request "$Api/khong-ton-tai-kiem-tra"
    if ($r.Status -ne 404) { throw "HTTP $($r.Status)" }
    if ($r.Body -notmatch [regex]::Escape("href=""$Web""")) { throw "Nút trên trang báo lỗi không trỏ về $Web" }
} "Đặt FRONTEND_URL trên Render bằng địa chỉ Vercel."

# 5. CORS: trình duyệt ở frontend có được gọi backend không
Test-Step "CORS cho phép frontend gọi API" {
    $r = Send-Request "$Api/api/all-links" -Method OPTIONS -Headers @{ Origin = $Web; "Access-Control-Request-Method" = "GET"; "Access-Control-Request-Headers" = "authorization" }
    $allow = $r.Headers["Access-Control-Allow-Origin"]
    if ($allow -ne $Web -and $allow -ne "*") { throw "Access-Control-Allow-Origin = '$allow' (HTTP $($r.Status))" }
    if ($allow -eq "*") { return "Đang cho phép mọi trang (*): nên đặt CORS_ORIGINS = $Web" }
    return "Access-Control-Allow-Origin: $allow"
} "Đặt CORS_ORIGINS trên Render đúng bằng $Web (không có / ở cuối)."

# 6. Frontend
Test-Step "Frontend mở được trang chủ" {
    $r = Send-Request "$Web/"
    if ($r.Status -ne 200) { throw "HTTP $($r.Status)" }
}

Test-Step "Frontend mở thẳng một trang con (/app/links) không bị 404" {
    $r = Send-Request "$Web/app/links"
    if ($r.Status -ne 200) { throw "HTTP $($r.Status)" }
} "Kiểm tra Root Directory của dự án Vercel là 'frontend' (để Vercel đọc được frontend/vercel.json)."

Test-Step "Frontend gọi đúng địa chỉ backend (VITE_API_URL)" {
    $html = (Send-Request "$Web/").Body
    $m = [regex]::Match($html, 'src="(/assets/[^"]+\.js)"')
    if (-not $m.Success) { return "Không tìm thấy file JS đã build (bản dev?), bỏ qua" }
    $js = (Send-Request ($Web + $m.Groups[1].Value)).Body
    if ($js -notmatch [regex]::Escape($Api)) {
        if ($js -match "localhost:8000") { throw "Frontend vẫn gọi http://localhost:8000" }
        throw "Không thấy $Api trong mã frontend"
    }
} "Đặt VITE_API_URL = $Api trong Vercel > Settings > Environment Variables, rồi Redeploy (biến này được ghi vào lúc build)."

# Dọn liên kết thử
if ($script:code -and $script:token) {
    try { Send-Request "$Api/api/links/$($script:code)?force=true" -Method DELETE -Headers @{ Authorization = "Bearer $($script:token)" } | Out-Null } catch { }
}

Write-Host ""
if ($script:failed -eq 0) {
    Write-Host "Tất cả đều đạt. Mở $Web và đăng nhập bằng $DemoEmail để thử." -ForegroundColor Green
    exit 0
} else {
    Write-Host "$($script:failed) mục hỏng, xem gợi ý 'Cách sửa' ở trên." -ForegroundColor Red
    exit 1
}
