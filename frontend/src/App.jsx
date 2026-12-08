import React, { useState, useEffect } from 'react';

const API_URL = "http://localhost:8000";

export default function App() {
  const [currentScreen, setCurrentScreen] = useState('login');
  const [lang, setLang] = useState(localStorage.getItem('lang') || 'vi');

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState(''); 
  const [email, setEmail] = useState('');
  const [forgotEmail, setForgotEmail] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [resetPassword, setResetPassword] = useState('');
  const [resetConfirmPassword, setResetConfirmPassword] = useState('');
  const [resetEmail, setResetEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [countdown, setCountdown] = useState(0);

  useEffect(() => {
    if (countdown <= 0) return;
    const timer = setTimeout(() => {
      setCountdown(countdown - 1);
    }, 1000);
    return () => clearTimeout(timer);
  }, [countdown]);

  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editingShortCode, setEditingShortCode] = useState('');
  const [editExpiredAt, setEditExpiredAt] = useState('');
  const [editLinkStatus, setEditLinkStatus] = useState('');
  const [editLinkName, setEditLinkName] = useState('');

  // const [isOAuthSimOpen, setIsOAuthSimOpen] = useState(false);
  // const [oauthProvider, setOauthProvider] = useState('');
  // const [customOAuthEmail, setCustomOAuthEmail] = useState('');

  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [showRegPassword, setShowRegPassword] = useState(false);
  const [showRegConfirmPassword, setShowRegConfirmPassword] = useState(false);

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isQrOpen, setIsQrOpen] = useState(false);
  const [isSuccessOpen, setIsSuccessOpen] = useState(false);
  const [selectedShortCode, setSelectedShortCode] = useState('');
  const [createdShortUrl, setCreatedShortUrl] = useState('');
  const [activeShortCode, setActiveShortCode] = useState('');
  const [links, setLinks] = useState([]);
  const [analyticsData, setAnalyticsData] = useState(null);
  const [systemAlerts, setSystemAlerts] = useState([]);
  const [filterMode, setFilterMode] = useState('today');
  const [filterStartDate, setFilterStartDate] = useState('');
  const [filterEndDate, setFilterEndDate] = useState('');
  const [filterLinkCode, setFilterLinkCode] = useState('all');

  const [workspaces, setWorkspaces] = useState([]);
  const [currentWorkspace, setCurrentWorkspace] = useState('personal');
  const [isWorkspaceCreateOpen, setIsWorkspaceCreateOpen] = useState(false);
  const [newWorkspaceName, setNewWorkspaceName] = useState('');
  const [isInviteOpen, setIsInviteOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState('viewer');
  const [selectedWorkspaceId, setSelectedWorkspaceId] = useState(null);
  const [selectedWorkspaceForLink, setSelectedWorkspaceForLink] = useState('');
  const [workspaceMembers, setWorkspaceMembers] = useState([]);
  const [isMembersListOpen, setIsMembersListOpen] = useState(false);
  const [selectedWorkspaceName, setSelectedWorkspaceName] = useState('');
  const [isWorkspaceLinksOpen, setIsWorkspaceLinksOpen] = useState(false);
  const [workspaceLinks, setWorkspaceLinks] = useState([]);
  const [adminUsers, setAdminUsers] = useState([]);
  const [adminLinks, setAdminLinks] = useState([]);
  const [adminWorkspaces, setAdminWorkspaces] = useState([]);
  const [userRole, setUserRole] = useState(localStorage.getItem('role') || 'member');
  const [adminTab, setAdminTab] = useState('users');

  const [isAdminUserModalOpen, setIsAdminUserModalOpen] = useState(false);
  const [isAdminLinkModalOpen, setIsAdminLinkModalOpen] = useState(false);
  const [isAdminWorkspaceModalOpen, setIsAdminWorkspaceModalOpen] = useState(false);
  const [adminEditingUser, setAdminEditingUser] = useState(null);
  const [adminEditingLink, setAdminEditingLink] = useState(null);
  const [adminEditingWorkspace, setAdminEditingWorkspace] = useState(null);

  const [adminUserEmail, setAdminUserEmail] = useState('');
  const [adminUserUsername, setAdminUserUsername] = useState('');
  const [adminUserPassword, setAdminUserPassword] = useState('');
  const [adminUserRole, setAdminUserRole] = useState('member');

  const [adminLinkUrl, setAdminLinkUrl] = useState('');
  const [adminLinkAlias, setAdminLinkAlias] = useState('');
  const [adminLinkName, setAdminLinkName] = useState('');
  const [adminLinkOwnerEmail, setAdminLinkOwnerEmail] = useState('');
  const [adminLinkExpiredAt, setAdminLinkExpiredAt] = useState('');
  const [adminLinkStatus, setAdminLinkStatus] = useState('active');

  const [adminWorkspaceName, setAdminWorkspaceName] = useState('');
  const [adminWorkspaceOwnerEmail, setAdminWorkspaceOwnerEmail] = useState('');

  const [longUrl, setLongUrl] = useState('');
  const [linkName, setLinkName] = useState('');
  const [customAlias, setCustomAlias] = useState('');
  const [customDomain, setCustomDomain] = useState('');
  const [linkParams, setLinkParams] = useState('');
  const [expiredAt, setExpiredAt] = useState('');
  const [linkPassword, setLinkPassword] = useState('');
  const [theme, setTheme] = useState(localStorage.getItem('theme') || 'dark');
  const toggleTheme = () => {
    const nextTheme = theme === 'dark' ? 'light' : 'dark';
    setTheme(nextTheme);
    localStorage.setItem('theme', nextTheme);
  };

  const [toast, setToast] = useState({ show: false, type: 'success', title: '', message: '' });

  const MESSAGES = {
    vi: {
      brand: 'SLinkTrack',
      primaryTitle: 'Shortlink giúp bạn theo dõi và phân tích dữ liệu người dùng',
      usernameOrEmail: 'Địa chỉ Email',
      username: 'Tên tài khoản',
      email: 'Địa chỉ Email',
      password: 'Mật khẩu',
      confirmPassword: 'Xác nhận mật khẩu',
      login: '🔓 Đăng nhập',
      register: '✨ Đăng ký',
      registerSubmit: '✨ Hoàn tất đăng ký',
      forgot: 'Quên mật khẩu?',
      forgotTitle: 'Quên mật khẩu',
      forgotSubmit: 'Gửi yêu cầu',
      resetTitle: 'Đặt lại mật khẩu',
      resetSubmit: 'Cập nhật mật khẩu',
      createLink: '+ Tạo liên kết',
      copy: 'Copy',
      close: 'Đóng',
      cancel: 'Hủy',
      logout: 'Thoát',
      noAccount: 'Chưa có tài khoản?',
      haveAccount: 'Đã có tài khoản?',
      backToLogin: 'Quay lại đăng nhập',
      registerSuccess: 'Đăng ký thành công! Hãy đăng nhập lại.',
      linkCopied: 'Đã copy liên kết!',
      forgotSuccess: 'Nếu tài khoản tồn tại, email đặt lại mật khẩu đã được gửi.',
      resetSuccess: 'Mật khẩu đã được cập nhật thành công.',
      tokenMissing: 'Token không hợp lệ hoặc hết hạn. Vui lòng gửi yêu cầu lại.',
      chartHint: 'Chọn một liên kết để xem mã QR',
      tableShort: 'Mã ngắn',
      tableClicks: 'Lượt click',
      tableQr: 'Mã QR',
      filterByLabel: 'Lọc',
      dateRangeLabel: 'Khoảng thời gian',
      allLinks: 'Tất cả liên kết',
      today: 'Trong ngày',
      thisMonth: 'Trong tháng',
      thisYear: 'Trong năm',
      customRange: 'Tùy chọn ngày',
      fromLabel: 'Từ ngày',
      toLabel: 'Đến ngày',
      linkSelectionLabel: 'Chọn liên kết',
      wrongCredentials: 'Sai tài khoản hoặc mật khẩu.',
      dashboardTitle: 'Trang chủ',
      clicksSelectedLink: 'Số click liên kết đã chọn',
      totalLinks: 'Tổng số liên kết',
      systemTitle: 'Danh sách liên kết rút gọn',
      createSuccess: 'Khởi tạo thành công!',
      qrTitle: 'Mã QR',
      passwordMismatch: 'Mật khẩu nhập lại không trùng khớp.',
      resetInstruction: 'Vui lòng nhập mật khẩu mới để cập nhật.',
      emailPlaceholder: 'email@gmail.com',
      customAliasPlaceholder: 'Bí danh tùy chỉnh (không bắt buộc)...',
      domainPlaceholder: 'Tên miền tùy chỉnh (không bắt buộc)...',
      paramsPlaceholder: 'Tham số truy vấn (không bắt buộc)...',
      linkNameLabel: 'Tên liên kết (không bắt buộc)',
      aliasLabel: 'Bí danh tùy chỉnh',
      domainLabel: 'Tên miền tùy chỉnh',
      paramsLabel: 'Tham số liên kết',
      analyticsTitle: 'Thống kê liên kết',
      linkDetails: 'Dữ liệu click',
      exportData: 'Tải CSV',
      backToDashboard: 'Quay lại Trang chủ',
      viewLink: 'Xem thống kê',
      downloadError: 'Không thể tải dữ liệu.',
      currentLanguage: 'EN',
      switchLanguage: 'Chuyển ngôn ngữ',
      workspaces: 'Nhóm',
      createWorkspace: 'Tạo Nhóm mới',
      workspaceName: 'Tên Nhóm',
      inviteMember: 'Mời thành viên',
      memberEmail: 'Email người cần mời',
      viewMembers: 'Xem thành viên',
      membersList: 'Danh sách thành viên',
      viewLinks: 'Xem liên kết',
      workspaceLinksTitle: 'Danh sách liên kết trong nhóm',
      noWorkspaceLinks: 'Chưa có liên kết nào trong nhóm này.'
    },
    en: {
      brand: 'SLinkTrack',
      primaryTitle: 'Shortlink helps you track and analyze user data',
      usernameOrEmail: 'Email Address',
      username: 'Username',
      email: 'Email Address',
      password: 'Password',
      confirmPassword: 'Confirm Password',
      login: '🔓 Sign in',
      register: '✨ Register',
      registerSubmit: '✨ Complete registration',
      forgot: 'Forgot password?',
      forgotTitle: 'Forgot password',
      forgotSubmit: 'Send request',
      resetTitle: 'Reset password',
      resetSubmit: 'Update password',
      createLink: '+ Create link',
      copy: 'Copy',
      close: 'Close',
      cancel: 'Cancel',
      logout: 'Logout',
      noAccount: "Don't have an account?",
      haveAccount: 'Already have an account?',
      backToLogin: 'Back to login',
      registerSuccess: 'Registration successful! Please log in.',
      linkCopied: 'Link copied!',
      forgotSuccess: 'If your account exists, a reset email has been sent.',
      resetSuccess: 'Password updated successfully.',
      tokenMissing: 'Invalid or expired token. Please request a new reset.',
      chartHint: 'Select a link to show QR',
      tableShort: 'Shortcode',
      tableClicks: 'Clicks',
      tableQr: 'QR',
      filterByLabel: 'Filter',
      dateRangeLabel: 'Date range',
      allLinks: 'All links',
      today: 'Today',
      thisMonth: 'This month',
      thisYear: 'This year',
      customRange: 'Custom range',
      fromLabel: 'From',
      toLabel: 'To',
      linkSelectionLabel: 'Choose link',
      wrongCredentials: 'Wrong username or password.',
      dashboardTitle: 'Dashboard',
      clicksSelectedLink: 'Selected link clicks',
      totalLinks: 'Total links',
      systemTitle: 'Shortened links list',
      createSuccess: 'Created successfully!',
      qrTitle: 'QR Code',
      passwordMismatch: 'Password confirmation does not match.',
      resetInstruction: 'Enter a new password to update it.',
      emailPlaceholder: 'email@gmail.com',
      customAliasPlaceholder: 'Custom alias (optional)...',
      domainPlaceholder: 'Custom domain (optional)...',
      paramsPlaceholder: 'Query params (optional)...',
      linkNameLabel: 'Link name (optional)',
      aliasLabel: 'Custom alias',
      domainLabel: 'Custom domain',
      paramsLabel: 'URL params',
      analyticsTitle: 'Link Analytics',
      linkDetails: 'Click Data',
      exportData: 'Download CSV',
      backToDashboard: 'Back to Dashboard',
      viewLink: 'View analytics',
      downloadError: 'Unable to download data.',
      currentLanguage: 'EN',
      switchLanguage: 'Switch language',
      workspaces: 'Workspaces',
      createWorkspace: 'Create Workspace',
      workspaceName: 'Workspace Name',
      inviteMember: 'Invite Member',
      memberEmail: 'Member Email',
      viewMembers: 'View members',
      membersList: 'Members list',
      viewLinks: 'View links',
      workspaceLinksTitle: 'Workspace Links List',
      noWorkspaceLinks: 'No links created in this workspace yet.'
    }
  };

  const t = MESSAGES[lang] || MESSAGES.vi;

  const showNotification = (type, title, message) => {
    setToast({ show: true, type, title, message });
    setTimeout(() => setToast(prev => ({ ...prev, show: false })), 4000);
  };

  const updateLanguage = (value) => {
    setLang(value);
    localStorage.setItem('lang', value);
  };

  const toggleLanguage = () => {
    const nextLang = lang === 'vi' ? 'en' : 'vi';
    updateLanguage(nextLang);
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    try {
      const params = new URLSearchParams();
      params.append('username', username.trim());
      params.append('password', password);

      const response = await fetch(`${API_URL}/api/auth/token`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
        body: params.toString()
      });

      const data = await response.json();

      if (response.ok) {
        localStorage.setItem('token', data.access_token);
        localStorage.setItem('username', username.trim());
        localStorage.setItem('role', data.role || 'member');
        setUserRole(data.role || 'member');
        showNotification('success', `✅ ${t.toastSuccess}`, data.message || 'Đăng nhập thành công!');
        setCurrentScreen('dashboard');
        fetchAllLinks();
      } else {
        showNotification('error', `❌ ${t.toastError}`, data.detail || t.wrongCredentials);
      }
    } catch (err) {
      showNotification('error', `💥 ${t.toastError}`, t.connectBackend);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    if (password !== confirmPassword) {
      showNotification('warning', '⚠️ Cảnh báo', t.passwordMismatch);
      return;
    }
    try {
      const response = await fetch(`${API_URL}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: username.trim(), email: email.trim(), password })
      });
      const data = await response.json();
      if (response.ok) {
        showNotification('success', `✨ ${t.toastSuccess}`, data.message || t.registerSuccess);
        setCurrentScreen('login');
        setPassword('');
        setConfirmPassword('');
      } else {
        showNotification('error', `❌ ${t.toastError}`, data.detail || t.registerFailed);
      }
    } catch (err) {
      showNotification('error', `💥 ${t.toastError}`, t.connectBackend);
    }
  };

  const handleForgotSubmit = async (e) => {
    e.preventDefault();
    try {
      const emailVal = forgotEmail.trim();
      const response = await fetch(`${API_URL}/api/auth/forgot`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: emailVal })
      });
      const data = await response.json();
      if (response.ok) {
        showNotification('success', `✉️ ${t.toastSuccess}`, data.message || t.forgotSuccess);
        setForgotEmail('');
        setResetEmail(emailVal);
        setCountdown(60);
        if (data.otp) {
          setOtp(data.otp);
        }
        setCurrentScreen('reset');
      } else {
        showNotification('error', `❌ Lỗi`, data.detail || 'Có lỗi xảy ra');
      }
    } catch (err) {
      showNotification('error', `💥 Lỗi`, t.connectBackend);
    }
  };

  const handleResendOtp = async () => {
    if (countdown > 0) return;
    try {
      const response = await fetch(`${API_URL}/api/auth/forgot`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: resetEmail })
      });
      const data = await response.json();
      if (response.ok) {
        showNotification('success', `✉️ ${t.toastSuccess}`, data.message || t.forgotSuccess);
        setCountdown(60);
        if (data.otp) {
          setOtp(data.otp);
        }
      } else {
        showNotification('error', `❌ Lỗi`, data.detail || 'Có lỗi xảy ra');
      }
    } catch (err) {
      showNotification('error', `💥 Lỗi`, t.connectBackend);
    }
  };

  const handleResetSubmit = async (e) => {
    e.preventDefault();
    if (!resetEmail) {
      showNotification('warning', '⚠️ Cảnh báo', 'Thiếu thông tin email');
      return;
    }
    if (!otp) {
      showNotification('warning', '⚠️ Cảnh báo', 'Vui lòng nhập mã OTP');
      return;
    }
    if (resetPassword !== resetConfirmPassword) {
      showNotification('warning', '⚠️ Cảnh báo', t.passwordMismatch);
      return;
    }
    try {
      const response = await fetch(`${API_URL}/api/auth/reset`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          email: resetEmail, 
          otp: otp.trim(), 
          new_password: resetPassword 
        })
      });
      const data = await response.json();
      if (response.ok) {
        showNotification('success', `✅ ${t.toastSuccess}`, data.message || t.resetSuccess);
        setResetPassword('');
        setResetConfirmPassword('');
        setOtp('');
        setResetEmail('');
        setCurrentScreen('login');
      } else {
        showNotification('error', `❌ Lỗi`, data.detail || 'Có lỗi xảy ra');
      }
    } catch (err) {
      showNotification('error', `💥 ${t.toastError}`, t.connectBackend);
    }
  };

  const buildAnalyticsQuery = () => {
    const params = new URLSearchParams();
    if (filterMode) params.append('period', filterMode);
    if (filterMode === 'custom') {
      if (filterStartDate) params.append('start_date', filterStartDate);
      if (filterEndDate) params.append('end_date', filterEndDate);
    }
    if (currentWorkspace && currentWorkspace !== 'personal') {
      params.append('workspace_id', currentWorkspace);
    }
    return params.toString() ? `?${params.toString()}` : '';
  };

  const fetchAllLinks = async () => {
    try {
      const token = localStorage.getItem('token');
      const headers = {};
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }
      
      let url = `${API_URL}/api/all-links`;
      if (currentWorkspace && currentWorkspace !== 'personal') {
        url += `?workspace_id=${currentWorkspace}`;
      }

      const response = await fetch(url, { headers });
      if (response.ok) {
        const data = await response.json();
        setLinks(data);
        if (data.length > 0) {
          const targetCode = filterLinkCode === 'all' ? 'all' : filterLinkCode || data[0].short_code;
          fetchLinkAnalytics(targetCode);
        }
      } else {
        if (response.status === 401) {
          handleAuthExpiry();
          return;
        }
      }
    } catch (err) { console.error(err); }
  };

  const handleAuthExpiry = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('username');
    setCurrentScreen('login');
    showNotification('error', '⚠️ Phiên đăng nhập hết hạn', 'Vui lòng đăng nhập lại.');
  };

  const fetchLinkAnalytics = async (shortCode = filterLinkCode || 'all') => {
    try {
      const token = localStorage.getItem('token');
      const headers = {};
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }
      const queryString = buildAnalyticsQuery();
      const targetCode = shortCode || (filterLinkCode === 'all' ? 'all' : 'all');
      const response = await fetch(`${API_URL}/api/analytics/${targetCode}${queryString}`, { headers });
      if (response.ok) {
        const data = await response.json();
        setAnalyticsData(data);
      } else {
        if (response.status === 401) {
          handleAuthExpiry();
          return;
        }
      }
    } catch (err) { console.error(err); }
  };

  return (
    <div className={`flex min-h-screen ${theme === 'light' ? 'light-theme' : ''} text-[#e8e8f0] bg-[#0a0a0f]`}>
      {toast.show && (
        <div className="fixed top-5 right-5 z-[9999] p-4 rounded-xl border flex items-start gap-3 w-[340px] shadow-2xl backdrop-blur-md"
          style={{ backgroundColor: toast.type === 'success' ? 'rgba(85,239,196,0.1)' : 'rgba(255,118,117,0.1)', borderColor: toast.type === 'success' ? '#55efc4' : '#ff7675' }}>
          <div className="text-xs font-bold uppercase">{toast.title}</div>
          <div className="text-[11px] mt-1">{toast.message}</div>
        </div>
      )}
      
      {currentScreen === 'login' && (
        <div className="w-full min-h-screen flex items-center justify-center p-6 md:p-12 relative bg-[#0a0a0f] overflow-y-auto">
          
          {/* Đa ngôn ngữ & Sáng tối đặt ở góc trên cùng bên phải */}
          <div className="absolute top-4 right-4 flex items-center gap-2 z-50">
            <select value={lang} onChange={(e) => updateLanguage(e.target.value)} className="bg-[#18181f] border border-[rgba(255,255,255,0.1)] rounded-xl px-3 py-1.5 text-xs text-white outline-none cursor-pointer">
              <option value="vi">VN</option>
              <option value="en">EN</option>
            </select>
            <select value={theme} onChange={(e) => { setTheme(e.target.value); localStorage.setItem('theme', e.target.value); }} className="bg-[#18181f] border border-[rgba(255,255,255,0.1)] rounded-xl px-3 py-1.5 text-xs text-white outline-none cursor-pointer">
              <option value="dark">{lang === 'vi' ? 'Tối' : 'Dark'}</option>
              <option value="light">{lang === 'vi' ? 'Sáng' : 'Light'}</option>
            </select>
          </div>

          {/* Wrapper căn chỉnh khoảng cách giống Facebook */}
          <div className="w-full max-w-[980px] flex flex-col md:flex-row items-center justify-between gap-12 md:gap-20 mx-auto py-12">
            {/* CỘT TRÁI: LOGO & SLOGAN */}
            <div className="w-full max-w-[400px] text-center md:text-left flex flex-col justify-center select-none shrink-0">
              <h1 className="text-4xl md:text-6xl font-extrabold tracking-tight text-[#6c5ce7] mb-4">
                SLink<span className="text-[#a29bfe]">Track</span>
              </h1>
              <h2 className="text-sm md:text-lg font-medium text-[#e8e8f0] leading-relaxed">
                {t.primaryTitle}
              </h2>
            </div>

            {/* CỘT PHẢI: THẺ ĐĂNG NHẬP (LOGIN CARD) */}
            <div className="w-full max-w-[396px] shrink-0">
              <div className="bg-[#111118] border border-[rgba(255,255,255,0.07)] rounded-xl p-6 shadow-[0_2px_4px_rgba(0,0,0,0.1),_0_8px_16px_rgba(0,0,0,0.1)] flex flex-col gap-4">
                <form onSubmit={handleLogin} className="flex flex-col gap-4">
                  {/* Email address field */}
                  <input 
                    required 
                    type="text" 
                    className="bg-[#18181f] border border-[rgba(255,255,255,0.07)] rounded-lg px-4 py-3 text-xs text-white outline-none font-mono" 
                    value={username} 
                    onChange={(e) => setUsername(e.target.value)} 
                    placeholder={t.usernameOrEmail} 
                  />

                  {/* Password field */}
                  <div className="relative flex items-center">
                    <input 
                      required 
                      type={showLoginPassword ? 'text' : 'password'} 
                      className="w-full bg-[#18181f] border border-[rgba(255,255,255,0.07)] rounded-lg px-4 py-3 pr-10 text-xs text-white outline-none font-mono" 
                      value={password} 
                      onChange={(e) => setPassword(e.target.value)} 
                      placeholder={t.password} 
                    />
                    <button type="button" className="absolute right-3 text-xs opacity-70 hover:opacity-100" onClick={() => setShowLoginPassword(!showLoginPassword)}>
                      {showLoginPassword ? '👁️' : '🙈'}
                    </button>
                  </div>

                  {/* Login button */}
                  <button type="submit" className="bg-[#6c5ce7] text-white text-sm font-bold py-3 rounded-lg cursor-pointer hover:bg-[#5b4bc4] transition-colors">
                    {t.login}
                  </button>

                  {/* Forgot password button */}
                  <button type="button" onClick={() => setCurrentScreen('forgot')} className="text-center text-xs text-[#a29bfe] hover:underline cursor-pointer block mt-1">
                    {t.forgot}
                  </button>
                </form>

                {/* Login with social accounts (Commented out)
                <div className="flex flex-col gap-2 mt-1">
                  <button 
                    type="button" 
                    onClick={() => handleOAuthLogin('google')}
                    className="w-full bg-white text-black hover:bg-gray-100 border border-gray-300 font-bold py-2.5 px-4 rounded-lg flex items-center justify-center gap-2 cursor-pointer transition-colors text-[11px]"
                  >
                    <img src="https://upload.wikimedia.org/wikipedia/commons/c/c1/Google_%22G%22_logo.svg" alt="Google logo" className="w-4 h-4" />
                    {lang === 'vi' ? 'Đăng nhập bằng Google' : 'Sign in with Google'}
                  </button>
                  <button 
                    type="button" 
                    onClick={() => handleOAuthLogin('facebook')}
                    className="w-full bg-[#1877f2] hover:bg-[#166fe5] text-white font-bold py-2.5 px-4 rounded-lg flex items-center justify-center gap-2 cursor-pointer transition-colors text-[11px]"
                  >
                    <img src="https://upload.wikimedia.org/wikipedia/commons/0/51/Facebook_f_logo_%282019%29.svg" alt="Facebook logo" className="w-4 h-4" />
                    {lang === 'vi' ? 'Đăng nhập bằng Facebook' : 'Log in with Facebook'}
                  </button>
                </div>
                */}

                {/* Separator line */}
                <hr className="border-t border-[rgba(255,255,255,0.07)] my-1" />

                {/* Green register button */}
                <button 
                  type="button" 
                  onClick={() => setCurrentScreen('register')} 
                  className="bg-[#42b72a] hover:bg-[#36a420] text-white text-xs font-bold py-2.5 px-4 rounded-lg transition-colors mx-auto block cursor-pointer whitespace-nowrap"
                >
                  {lang === 'vi' ? 'Tạo tài khoản mới' : 'Create new account'}
                </button>
              </div>
            </div>
          </div>

        </div>
      )}

      {currentScreen === 'register' && (
        <div className="w-full min-h-screen flex items-center justify-center p-4">
          <div className="bg-[#111118] border border-[rgba(255,255,255,0.07)] rounded-2xl w-[400px] p-8 shadow-2xl relative">
            <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-[#00cec9] to-[#6c5ce7]"></div>
            <div className="flex items-center justify-between gap-3 mb-6">
              <div className="text-2xl font-extrabold text-[#e8e8f0] whitespace-nowrap shrink-0">{t.register}</div>
              <div className="flex gap-2">
                <select value={lang} onChange={(e) => updateLanguage(e.target.value)} className="bg-[#18181f] border border-[rgba(255,255,255,0.1)] rounded-xl px-3 py-2 text-xs text-white outline-none cursor-pointer">
                  <option value="vi">VN</option>
                  <option value="en">EN</option>
                </select>
                <select value={theme} onChange={(e) => { setTheme(e.target.value); localStorage.setItem('theme', e.target.value); }} className="bg-[#18181f] border border-[rgba(255,255,255,0.1)] rounded-xl px-3 py-2 text-xs text-white outline-none cursor-pointer">
                  <option value="dark">{lang === 'vi' ? 'Tối' : 'Dark'}</option>
                  <option value="light">{lang === 'vi' ? 'Sáng' : 'Light'}</option>
                </select>
              </div>
            </div>
            <form onSubmit={handleRegister} className="flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] font-bold text-[#7a7a9a] uppercase">{t.username}</label>
                <input required type="text" className="bg-[#18181f] border border-[rgba(255,255,255,0.07)] rounded-lg p-2.5 text-xs text-white outline-none font-mono" value={username} onChange={(e) => setUsername(e.target.value)} placeholder={t.username} />
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] font-bold text-[#7a7a9a] uppercase">{t.email}</label>
                <input required type="email" className="bg-[#18181f] border border-[rgba(255,255,255,0.07)] rounded-lg p-2.5 text-xs text-white outline-none font-mono" value={email} onChange={(e) => setEmail(e.target.value)} placeholder={t.emailPlaceholder} />
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] font-bold text-[#7a7a9a] uppercase">{t.password}</label>
                <div className="relative flex items-center">
                  <input required type={showRegPassword ? 'text' : 'password'} className="w-full bg-[#18181f] border border-[rgba(255,255,255,0.07)] rounded-lg p-2.5 pr-10 text-xs text-white outline-none" value={password} onChange={(e) => setPassword(e.target.value)} />
                  <button type="button" className="absolute right-3 text-xs" onClick={() => setShowRegPassword(!showRegPassword)}>{showRegPassword ? '👁️' : '🙈'}</button>
                </div>
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] font-bold text-[#7a7a9a] uppercase">{t.confirmPassword}</label>
                <div className="relative flex items-center">
                  <input required type={showRegConfirmPassword ? 'text' : 'password'} className="w-full bg-[#18181f] border border-[rgba(255,255,255,0.07)] rounded-lg p-2.5 pr-10 text-xs text-white outline-none" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} />
                  <button type="button" className="absolute right-3 text-xs" onClick={() => setShowRegConfirmPassword(!showRegConfirmPassword)}>{showRegConfirmPassword ? '👁️' : '🙈'}</button>
                </div>
              </div>
              <button type="submit" className="bg-[#00cec9] text-[#0a0a0f] text-xs font-bold py-2.5 rounded-xl cursor-pointer">{t.registerSubmit}</button>
            </form>
            <div className="text-center text-xs text-[#7a7a9a] mt-5">{t.haveAccount} <span className="text-[#a29bfe] cursor-pointer hover:underline" onClick={() => setCurrentScreen('login')}>{t.login}</span></div>
          </div>
        </div>
      )}

      {currentScreen === 'forgot' && (
        <div className="w-full min-h-screen flex items-center justify-center p-4">
          <div className="bg-[#111118] border border-[rgba(255,255,255,0.07)] rounded-2xl w-[400px] p-8 shadow-2xl relative">
            <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-[#fdcb6e] to-[#6c5ce7]"></div>
            <div className="text-2xl font-extrabold text-[#e8e8f0] mb-6">{t.forgotTitle}</div>
            <form onSubmit={handleForgotSubmit} className="flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] font-bold text-[#7a7a9a] uppercase">{t.email}</label>
                <input required type="email" className="bg-[#18181f] border border-[rgba(255,255,255,0.07)] rounded-lg p-2.5 text-xs text-white outline-none" value={forgotEmail} onChange={(e) => setForgotEmail(e.target.value)} placeholder={t.emailPlaceholder} />
              </div>
              <button type="submit" className="bg-[#fdcb6e] text-[#0a0a0f] text-xs font-bold py-2.5 rounded-xl cursor-pointer">{t.forgotSubmit}</button>
            </form>
            <div className="text-center text-xs text-[#7a7a9a] mt-5"><button className="text-[#a29bfe] cursor-pointer hover:underline" onClick={() => setCurrentScreen('login')}>{t.backToLogin}</button></div>
          </div>
        </div>
      )}

      {currentScreen === 'reset' && (
        <div className="w-full min-h-screen flex items-center justify-center p-4">
          <div className="bg-[#111118] border border-[rgba(255,255,255,0.07)] rounded-2xl w-[400px] p-8 shadow-2xl relative">
            <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-[#4ade80] to-[#60a5fa]"></div>
            <div className="text-2xl font-extrabold text-[#e8e8f0] mb-6">{t.resetTitle}</div>
            <form onSubmit={handleResetSubmit} className="flex flex-col gap-4">
              <div className="rounded-xl bg-[#14141c] border border-[rgba(255,255,255,0.06)] p-4 text-[11px] text-[#7a7a9a]">
                {lang === 'vi' 
                  ? `Mã OTP đã được gửi đến email ${resetEmail}. Mã có hiệu lực trong 5 phút.` 
                  : `OTP code sent to email ${resetEmail}. Valid for 5 minutes.`}
              </div>
              
              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] font-bold text-[#7a7a9a] uppercase">{lang === 'vi' ? 'Mã OTP (6 chữ số)' : 'OTP Code (6 digits)'}</label>
                <div className="flex gap-2">
                  <input required type="text" maxLength={6} className="bg-[#18181f] border border-[rgba(255,255,255,0.07)] rounded-lg p-2.5 text-xs text-white outline-none font-mono flex-1 text-center text-lg tracking-widest" value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))} placeholder="123456" />
                  
                  <button 
                    type="button" 
                    disabled={countdown > 0} 
                    onClick={handleResendOtp}
                    className={`text-xs px-3 rounded-lg font-bold transition-all cursor-pointer ${countdown > 0 ? 'bg-[#18181f] text-[#7a7a9a] border border-[rgba(255,255,255,0.05)] cursor-not-allowed' : 'bg-[#6c5ce7] text-white hover:bg-[#5b4bc4]'}`}
                  >
                    {countdown > 0 
                      ? (lang === 'vi' ? `Gửi lại (${countdown}s)` : `Resend (${countdown}s)`) 
                      : (lang === 'vi' ? 'Gửi lại OTP' : 'Resend OTP')}
                  </button>
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] font-bold text-[#7a7a9a] uppercase">{lang === 'vi' ? 'Mật khẩu mới' : 'New password'}</label>
                <input required type={showRegPassword ? 'text' : 'password'} className="bg-[#18181f] border border-[rgba(255,255,255,0.07)] rounded-lg p-2.5 text-xs text-white outline-none" value={resetPassword} onChange={(e) => setResetPassword(e.target.value)} />
              </div>
              
              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] font-bold text-[#7a7a9a] uppercase">{t.confirmPassword}</label>
                <input required type={showRegConfirmPassword ? 'text' : 'password'} className="bg-[#18181f] border border-[rgba(255,255,255,0.07)] rounded-lg p-2.5 text-xs text-white outline-none" value={resetConfirmPassword} onChange={(e) => setResetConfirmPassword(e.target.value)} />
              </div>

              <button type="submit" className="bg-[#4ade80] text-[#0a0a0f] text-xs font-bold py-2.5 rounded-xl cursor-pointer">{t.resetSubmit}</button>
            </form>
            <div className="text-center text-xs text-[#7a7a9a] mt-5"><button className="text-[#a29bfe] cursor-pointer hover:underline" onClick={() => setCurrentScreen('login')}>{t.backToLogin}</button></div>
          </div>
        </div>
      )}

    </div>
  );
}
