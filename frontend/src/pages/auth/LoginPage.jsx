import React, { useState } from 'react';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import Alert from '../../components/ui/Alert';
import logoImg from '../../assets/logo/logo.png';
import { authApi } from '../../service/authApi';
import {
  MailIcon,
  LockIcon,
  EyeIcon,
  EyeOffIcon,
  ArrowLeftIcon,
  UsersIcon,
  BookOpenIcon,
  BuildingOfficeIcon,
} from '../../assets/icon/IconSvg';

const ROLE_OPTIONS = [
  {
    id: 'mahasiswa',
    label: 'Mahasiswa',
    placeholder: 'NIM Kampus (cth: 250411100001)',
    defaultIdentifier: '250411100001',
    defaultPassword: 'password123',
    icon: <UsersIcon className="w-4 h-4" />,
    targetPath: '/mahasiswa',
    desc: 'Pengisian & Batal KRS/KPRS, Antrean Kelas, Bimbingan DPA & Dokumen KRS Sah',
  },
  {
    id: 'dosen',
    label: 'Dosen DPA',
    placeholder: 'NIP / NIDN Dosen (cth: 197807252005012001)',
    defaultIdentifier: '197807252005012001',
    defaultPassword: 'password123',
    icon: <BookOpenIcon className="w-4 h-4" />,
    targetPath: '/dosen',
    desc: 'Pengaturan Jadwal Perwalian, Evaluasi IPS & Validasi KRS Selama Masa KRS/KPRS',
  },
  {
    id: 'kaprodi',
    label: 'Kaprodi',
    placeholder: 'NIP Kaprodi (cth: 198303052006042002)',
    defaultIdentifier: '198303052006042002',
    defaultPassword: 'password123',
    icon: <BuildingOfficeIcon className="w-4 h-4" />,
    targetPath: '/kaprodi',
    desc: 'Penetapan MK & Kuota, Plotting Dosen & Ruang, Kelas Baru & Validasi Pasca-KPRS',
  },
];

export default function LoginPage() {
  const [selectedRole, setSelectedRole] = useState(ROLE_OPTIONS[0].id);
  const [identifier, setIdentifier] = useState(ROLE_OPTIONS[0].defaultIdentifier);
  const [password, setPassword] = useState(ROLE_OPTIONS[0].defaultPassword);
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const roles = ROLE_OPTIONS;
  const currentRoleObj = roles.find((r) => r.id === selectedRole) || roles[0];

  const handleSelectRole = (role) => {
    setSelectedRole(role.id);
    setIdentifier(role.defaultIdentifier);
    setPassword(role.defaultPassword);
    setError('');
    setSuccessMsg('');
  };

  const navigate = (path) => {
    window.history.pushState({}, '', path);
    window.dispatchEvent(new PopStateEvent('popstate'));
  };

   const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');

    if (!identifier.trim()) {
      setError(`Silakan masukkan ${selectedRole === 'mahasiswa' ? 'NIM' : 'NIP / Username'} Anda`);
      return;
    }
    if (!password) {
      setError('Kata sandi wajib diisi');
      return;
    }

    setIsLoading(true);

    try {
      // 1. Panggil API Login Backend Go
      const data = await authApi.login(identifier, password);

      // 2. Simpan JWT token dan data user ke localStorage
      authApi.saveSession(data.token, data.user);

      setSuccessMsg(`Login berhasil sebagai ${data.user.role.toUpperCase()}. Mengalihkan ke dashboard...`);

      // 3. Arahkan ke dashboard sesuai role akun yang login
      setTimeout(() => {
        if (data.user.role === 'mahasiswa') {
          navigate('/mahasiswa');
        } else if (data.user.role === 'dosen') {
          navigate('/dosen');
        } else if (data.user.role === 'kaprodi') {
          navigate('/kaprodi');
        } else {
          navigate(currentRoleObj.targetPath);
        }
      }, 600);
    } catch (err) {
      // Tampilkan error jika akun salah atau server backend tidak aktif
      setError(err.message || 'Login gagal, periksa koneksi atau kredensial Anda');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F4FAFD] flex font-sans text-[#23364A] antialiased select-none">
      {/* SISI KIRI: Branding & Identitas Resmi UTM */}
      <div className="hidden lg:flex lg:w-1/2 xl:w-5/12 bg-gradient-to-br from-[#0878C9] via-[#076bb3] to-[#065b98] p-10 flex-col justify-between relative overflow-hidden text-white">
        {/* Decorative Orbs */}
        <div className="absolute -top-24 -left-24 w-80 h-80 bg-white/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -right-24 w-80 h-80 bg-[#20B5A0]/25 rounded-full blur-3xl pointer-events-none" />

        {/* Brand Header */}
        <div className="relative z-10 flex items-center gap-3">
          <div className="w-12 h-12 flex items-center justify-center shrink-0">
            <img src={logoImg} alt="Universitas Trunojoyo Madura" className="w-full h-full object-contain drop-shadow-md" />
          </div>
          <div>
            <h1 className="font-heading font-extrabold text-xl tracking-tight text-white leading-tight">
              SIAKAD UTM
            </h1>
            <p className="text-xs text-blue-100 font-medium">
              Sistem Informasi Akademik
            </p>
          </div>
        </div>

        {/* Center: Logo Universitas Trunojoyo Madura */}
        <div className="relative z-10 my-auto py-6 flex flex-col items-center text-center">
          <div className="w-48 h-48 relative mb-5 flex items-center justify-center">
            <img
              src={logoImg}
              alt="Logo Universitas Trunojoyo Madura"
              className="w-full h-full object-contain drop-shadow-xl"
            />
          </div>
          <p className='font-heading font-extrabold text-xl tracking-tight text-white leading-tight uppercase'>Universitas Trunojoyo Madura</p>


        </div>


      </div>

      {/* SISI KANAN: Formulir Login */}
      <div className="w-full lg:w-1/2 xl:w-7/12 flex flex-col justify-between p-6 sm:p-12 lg:p-14 overflow-y-auto">
        {/* Top Bar: Navigasi ke Beranda */}
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="inline-flex items-center gap-2 text-xs font-semibold text-slate-500 hover:text-[#0878C9] transition-colors cursor-pointer"
          >
            <ArrowLeftIcon className="w-4 h-4" />
            <span>Kembali ke Beranda</span>
          </button>

          <span className="text-[11px] font-medium text-slate-500 text-right">
            Khusus Civitas Akademika Terdaftar (BAAK)
          </span>
        </div>

        {/* Center: Main Form Card */}
        <div className="w-full max-w-md mx-auto my-auto py-8">
          <div className="mb-6">
            <h2 className="text-2xl sm:text-3xl font-heading font-extrabold text-[#23364A]">
              Masuk ke Akun
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Pilih peran Anda dan masukkan identitas terdaftar untuk masuk.
            </p>
          </div>

          {/* Role Selector Pills */}
          <div className="mb-6">
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
              Pilih Peran Pengguna
            </label>
            <div className="grid grid-cols-3 gap-2 p-1.5 bg-slate-100/80 rounded-xl border border-slate-200">
              {roles.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => handleSelectRole(r)}
                  className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                    selectedRole === r.id
                      ? 'bg-white text-[#0878C9] shadow-xs font-bold'
                      : 'text-slate-600 hover:text-[#0878C9]'
                  }`}
                >
                  {r.icon}
                  <span>{r.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Alert Error / Success */}
          {error && (
            <div className="mb-4">
              <Alert variant="danger" dismissible onDismiss={() => setError('')}>
                {error}
              </Alert>
            </div>
          )}

          {successMsg && (
            <div className="mb-4">
              <Alert variant="success">{successMsg}</Alert>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <Input
                label={selectedRole === 'mahasiswa' ? 'NIM / Email' : 'NIP / Username / Email'}
                placeholder={currentRoleObj.placeholder}
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                icon={<MailIcon className="w-4 h-4 text-slate-400" />}
                autoComplete="username"
                required
              />
            </div>

            <div>
              <Input
                type={showPassword ? 'text' : 'password'}
                label="Kata Sandi"
                placeholder="Masukkan kata sandi akun"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                icon={<LockIcon className="w-4 h-4 text-slate-400" />}
                endIcon={
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="text-slate-400 hover:text-slate-600 transition-colors p-1"
                    title={showPassword ? 'Sembunyikan' : 'Tampilkan'}
                  >
                    {showPassword ? (
                      <EyeOffIcon className="w-4 h-4" />
                    ) : (
                      <EyeIcon className="w-4 h-4" />
                    )}
                  </button>
                }
                autoComplete="current-password"
                required
              />
            </div>

            <div className="flex items-center justify-between text-xs pt-1">
              <label className="flex items-center gap-2 cursor-pointer text-slate-600 select-none">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="rounded border-slate-300 text-[#0878C9] focus:ring-[#0878C9]"
                />
                <span>Ingat saya di perangkat ini</span>
              </label>

              <button
                type="button"
                onClick={() => {
                  setError('');
                  setSuccessMsg(
                    'Fitur pemulihan sandi: Silakan hubungi BAAK / Unit Layanan Akademik Universitas Trunojoyo Madura.'
                  );
                }}
                className="font-medium text-[#0878C9] hover:underline cursor-pointer"
              >
                Lupa sandi?
              </button>
            </div>

            <Button
              type="submit"
              variant="primary"
              size="lg"
              fullWidth
              isLoading={isLoading}
              loadingText="Memverifikasi Akun..."
              className="mt-2"
            >
              Masuk sebagai {currentRoleObj.label}
            </Button>
          </form>


        </div>

        {/* Footer */}
        <div className="text-center text-xs text-slate-400 pt-6">
          &copy; {new Date().getFullYear()} SIAKAD — Sistem Informasi Akademik. Dilindungi Hak Cipta.
        </div>
      </div>
    </div>
  );
}
