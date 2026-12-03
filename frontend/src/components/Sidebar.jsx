import React from 'react';
import logoImg from '../assets/logo/logo.png';
import { CloseIcon, LogoutIcon } from '../assets/icon/IconSvg';

/**
 * Reusable Jobie-Style Sidebar Component
 * Konsisten di semua portal (Mahasiswa, Dosen DPA, Kaprodi).
 * Mendukung badge status ringkas sesuai alur BPMN.
 */
export default function Sidebar({
  items = [],
  activeMenu = 'dashboard',
  onSelectMenu,
  onLogout,
  isCollapsed = false,
  isOpenMobile = false,
  onCloseMobile,
  brandTitle = 'SIAKAD',
  brandSubtitle = 'Portal Akademik',
}) {
  const handleItemClick = (item) => {
    if (onSelectMenu) onSelectMenu(item);
    if (onCloseMobile) onCloseMobile();
  };

  const badgeStyles = {
    warning: 'bg-amber-400 text-slate-900',
    danger: 'bg-rose-500 text-white',
    success: 'bg-emerald-400 text-slate-900',
    neutral: 'bg-white/20 text-white',
  };

  return (
    <>
      {/* Mobile Backdrop Overlay */}
      {isOpenMobile && (
        <div
          onClick={onCloseMobile}
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs lg:hidden transition-opacity duration-300"
          aria-hidden="true"
        />
      )}

      {/* Sidebar Container — Fixed to Viewport */}
      <aside
        className={`fixed top-0 bottom-0 left-0 z-50 h-screen h-[100dvh] flex flex-col justify-between bg-gradient-to-b from-[#0878C9] via-[#076bb3] to-[#065b98] text-white transition-all duration-300 ease-in-out select-none shadow-xl lg:shadow-none overflow-y-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden ${
          isCollapsed ? 'w-20' : 'w-72'
        } ${
          isOpenMobile ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        {/* Top: Logo & Branding */}
        <div>
          <div
            className={`flex items-center h-20 transition-all duration-300 ${
              isCollapsed ? 'justify-center px-0' : 'justify-between px-5'
            }`}
          >
            <div className={`flex items-center transition-all duration-300 ${isCollapsed ? 'justify-center' : 'gap-3'}`}>
              <div className="w-11 h-11 flex items-center justify-center shrink-0 transition-transform duration-300">
                <img
                  src={logoImg}
                  alt="Universitas Trunojoyo Madura"
                  className="w-full h-full object-contain drop-shadow-md"
                />
              </div>

              <div
                className={`flex flex-col justify-center overflow-hidden whitespace-nowrap transition-all duration-300 ease-in-out ${
                  isCollapsed ? 'opacity-0 max-w-0 pointer-events-none' : 'opacity-100 max-w-xs'
                }`}
              >
                <h1 className="font-heading font-bold text-xl tracking-tight leading-tight text-white">
                  {brandTitle}
                </h1>
                <p className="text-[11px] font-sans text-white/75 tracking-wide font-medium leading-tight mt-0.5">
                  {brandSubtitle}
                </p>
              </div>
            </div>

            <button
              onClick={onCloseMobile}
              className={`lg:hidden p-1.5 rounded-lg text-white/70 hover:text-white hover:bg-white/10 transition-all duration-200 ${
                isCollapsed ? 'hidden' : 'block'
              }`}
              aria-label="Tutup Menu"
            >
              <CloseIcon className="w-5 h-5" />
            </button>
          </div>

          {/* Navigation Links with Curved Concave Scoop */}
          <nav className="mt-4 pl-3.5 pr-3.5 lg:pr-0 space-y-1.5">
            {items.map((item) => {
              const isActive = activeMenu === item.id;

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleItemClick(item)}
                  title={isCollapsed ? item.label : undefined}
                  className={`w-full flex items-center ${
                    isCollapsed ? 'justify-center px-0' : 'justify-between pl-4 pr-3.5'
                  } gap-3 py-3 transition-all duration-200 text-[13px] font-medium cursor-pointer text-left relative ${
                    isActive
                      ? 'sidebar-scoop-active text-[#0878C9] font-bold z-10'
                      : 'text-white/85 hover:text-white hover:bg-white/10 rounded-xl mr-0 lg:mr-4 z-20'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0 text-left">
                    <span
                      className={`transition-colors duration-200 shrink-0 text-left flex items-center justify-center ${
                        isActive ? 'text-[#0878C9]' : 'text-white/90'
                      }`}
                    >
                      {item.icon}
                    </span>

                    <span
                      className={`font-sans tracking-tight text-left whitespace-nowrap truncate transition-all duration-300 ease-in-out ${
                        isCollapsed ? 'opacity-0 max-w-0 pointer-events-none' : 'opacity-100'
                      }`}
                    >
                      {item.label}
                    </span>
                  </div>

                  {!isCollapsed && item.badge && (
                    <span
                      className={`relative z-10 ml-auto min-w-[20px] h-5 px-1.5 inline-flex items-center justify-center rounded-full text-[10px] font-extrabold leading-none shrink-0 tabular-nums shadow-xs ${
                        isActive
                          ? 'bg-[#0878C9] text-white'
                          : badgeStyles[item.badgeVariant || 'neutral']
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom Section: Tombol Logout */}
        <div className="p-4 border-t border-white/10">
          <button
            type="button"
            onClick={() => {
              if (onLogout) {
                onLogout();
              } else {
                window.location.href = '/login';
              }
            }}
            title={isCollapsed ? 'Keluar (Logout)' : undefined}
            className={`w-full flex items-center justify-center gap-3 py-3 rounded-xl text-sm font-medium transition-all duration-200 cursor-pointer text-white/80 hover:text-white bg-white/5 hover:bg-rose-500/20 hover:border-rose-400/40 border border-white/10 active:scale-98 ${
              isCollapsed ? 'px-0' : 'px-4'
            }`}
          >
            <LogoutIcon className="w-5 h-5 shrink-0 text-white/80 group-hover:text-rose-300" />
            <span
              className={`overflow-hidden whitespace-nowrap transition-all duration-300 ease-in-out ${
                isCollapsed ? 'opacity-0 max-w-0 pointer-events-none' : 'opacity-100 max-w-xs'
              }`}
            >
              Keluar
            </span>
          </button>
        </div>
      </aside>
    </>
  );
}
