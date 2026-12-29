import { useState, useEffect } from 'react';
import {
  FileTextOutlined,
  CalendarOutlined,
  ClockCircleOutlined,
  ArrowRightOutlined,
  CheckSquareOutlined,
  TeamOutlined,
  SettingOutlined,
  PieChartOutlined,
  UserOutlined,
  TableOutlined,
  FileProtectOutlined,
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { type Role } from '../data/mock';

export default function Home() {
  const nav = useNavigate();
  const [currentRole, setCurrentRole] = useState<Role>('Nhân viên');

  useEffect(() => {
    const savedRole = localStorage.getItem('hicas_role') as Role;
    if (savedRole) setCurrentRole(savedRole);
  }, []);

  const getMenuItems = () => {
    const viewItems = [
      {
        icon: <TableOutlined />,
        title: 'Bảng công',
        desc: 'Xem lịch sử chấm công',
        path: '/timesheet',
        featured: true,
        tone: 'dark',
      },
    ];

    const registerItems = [
      {
        icon: <CalendarOutlined />,
        title: 'Đơn nghỉ phép',
        desc: 'Nghỉ phép, ốm, công tác',
        path: '/leave',
        featured: false,
        tone: 'orange',
      },
      {
        icon: <FileTextOutlined />,
        title: 'Đơn WFH',
        desc: 'Xin làm việc từ xa',
        path: '/wfh',
        featured: false,
        tone: 'stone',
      },
      {
        icon: <ClockCircleOutlined />,
        title: 'Đơn đi muộn',
        desc: 'Báo cáo đi muộn',
        path: '/late',
        featured: false,
        tone: 'orange',
      },
    ];

    const profileItem = {
      icon: <UserOutlined />,
      title: 'Thông tin nhân sự',
      desc: 'Khai báo PM/Leader',
      path: '/profile',
      featured: false,
      tone: 'stone',
    };

    const approveItems = [
      {
        icon: <CheckSquareOutlined />,
        title: 'Phê duyệt đơn',
        desc: 'Duyệt đơn của nhân viên',
        path: '/approval',
        featured: false,
        tone: 'orange',
      },
    ];

    const manageItems = [
      {
        icon: <FileProtectOutlined />,
        title: 'Quản lý đơn từ',
        desc: 'Hợp thức hóa quyết định và xuất file',
        path: '/order-management',
        featured: false,
        tone: 'orange',
      },
      {
        icon: <TeamOutlined />,
        title: 'Quản lý Quỹ & Hạn mức',
        desc: 'Theo dõi phép, WFH, đi muộn',
        path: '/leave/balance',
        featured: false,
        tone: 'stone',
      },
      {
        icon: <PieChartOutlined />,
        title: 'Báo cáo tổng hợp',
        desc: 'Xem quỹ phép & hạn mức toàn công ty',
        path: '/leave/balance',
        featured: false,
        tone: 'orange',
      },
      {
        icon: <SettingOutlined />,
        title: 'Quản trị hệ thống',
        desc: 'Cấu hình và danh mục',
        path: '/admin-settings',
        featured: false,
        tone: 'stone',
      },
    ];

    if (currentRole === 'Nhân viên') {
      return [...viewItems, ...registerItems, profileItem];
    }

    if (currentRole === 'PM' || currentRole === 'Leader') {
      return [...viewItems, ...registerItems, ...approveItems];
    }

    if (currentRole === 'HR') {
      return [
        ...viewItems,
        ...registerItems,
        manageItems[0],
        manageItems[1],
        manageItems[3],
      ];
    }

    if (currentRole === 'BGĐ') {
      return [...viewItems, ...registerItems, ...approveItems, manageItems[2]];
    }

    return [...viewItems, ...registerItems];
  };

  const items = getMenuItems();

  return (
    <div style={{ position: 'relative' }}>
      <div style={{ position: 'relative', zIndex: 1 }}>
        {/* Hero Banner */}
        <div
          className="hw-card mb-3 md:mb-5 overflow-hidden relative"
          style={{
            background: 'linear-gradient(135deg, #FFFFFF 0%, #FAF8F5 58%, #FFF0E4 100%)',
          }}
        >
          <div
            aria-hidden="true"
            className="anim-pulse-soft"
            style={{
              position: 'absolute',
              right: -24,
              bottom: -36,
              width: 170,
              height: 170,
              borderRadius: '50%',
              background: 'radial-gradient(circle, rgba(243, 112, 33, 0.14) 0%, rgba(243, 112, 33, 0.02) 70%)',
              pointerEvents: 'none',
            }}
          />

          <div className="px-4 py-3 sm:p-5 md:px-7 md:py-5 flex items-center justify-between gap-2 sm:gap-4">
            <div className="relative z-10 min-w-0 flex-1">
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '2.5px 9px',
                  borderRadius: 999,
                  marginBottom: 5,
                  background: '#232226',
                  color: '#FFFFFF',
                  fontSize: 10,
                  fontWeight: 700,
                  letterSpacing: '0.5px',
                }}
              >
                <span
                  style={{
                    width: 5.5,
                    height: 5.5,
                    borderRadius: '50%',
                    background: '#F37021',
                  }}
                />
                HI WORKSPACE
              </div>

              <h1 className="text-[17px] sm:text-xl md:text-2xl font-extrabold text-[#232226] m-0 mb-0.5 tracking-tight leading-snug">
                Xin chào,{' '}
                <span style={{ color: '#F37021' }}>{currentRole}</span>
              </h1>

              <p className="text-[#64626A] m-0 text-[11.5px] sm:text-xs md:text-sm font-medium">
                Chọn chức năng bạn muốn sử dụng
              </p>
            </div>

            {/* Tranh minh họa hoạt họa */}
            <div className="flex items-center justify-center relative z-10 flex-shrink-0" aria-hidden="true">
              <svg className="w-[96px] h-[66px] sm:w-[148px] sm:h-[96px] md:w-[172px] md:h-[112px]" viewBox="0 0 210 136" fill="none">
                <ellipse cx="115" cy="118" rx="74" ry="8" fill="#E6E2DA" />
                <g className="anim-float">
                  <rect x="14" y="24" width="44" height="36" rx="10" fill="#FFFFFF" stroke="#232226" strokeWidth="2" />
                  <rect x="14" y="24" width="44" height="11" rx="5" fill="#F37021" />
                  <circle cx="26" cy="46" r="3" fill="#232226" />
                  <circle cx="36" cy="46" r="3" fill="#F37021" />
                  <circle cx="46" cy="46" r="3" fill="#D5CFC4" />
                </g>
                <g className="anim-float-reverse">
                  <rect x="154" y="18" width="42" height="32" rx="9" fill="#232226" />
                  <circle cx="175" cy="34" r="9" fill="#F37021" />
                  <path d="M171 34L174 37L180 31" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                </g>
                <path
                  d="M78 114C78 92 90 80 108 80C126 80 138 92 138 114H78Z"
                  fill="#F37021"
                  stroke="#232226"
                  strokeWidth="2.2"
                  strokeLinejoin="round"
                />
                <path d="M101 80L108 89L115 80" fill="#FFFFFF" stroke="#232226" strokeWidth="2" strokeLinejoin="round" />
                <circle cx="108" cy="54" r="18" fill="#FFE7D6" stroke="#232226" strokeWidth="2.2" />
                <path
                  d="M90 52C90 39 99 32 111 32C122 32 128 39 127 49C122 44 114 43 105 45C98 46 93 49 90 52Z"
                  fill="#232226"
                />
                <circle cx="103" cy="55" r="1.8" fill="#232226" />
                <circle cx="114" cy="55" r="1.8" fill="#232226" />
                <path d="M105 61C107 63 110 63 112 61" stroke="#232226" strokeWidth="1.8" strokeLinecap="round" />
                <rect x="82" y="92" width="54" height="24" rx="5" fill="#FFFFFF" stroke="#232226" strokeWidth="2.2" />
                <circle cx="109" cy="104" r="4" fill="#F37021" />
                <line x1="74" y1="116" x2="144" y2="116" stroke="#232226" strokeWidth="2.5" strokeLinecap="round" />
                <circle cx="68" cy="22" r="3.5" fill="#F37021" />
                <circle cx="144" cy="64" r="3" fill="#232226" />
                <path d="M148 16L151 13M151 16L148 13" stroke="#F37021" strokeWidth="1.8" strokeLinecap="round" />
              </svg>
            </div>
          </div>
        </div>

        <div className="grid gap-2.5 sm:gap-3.5 md:gap-4 grid-cols-2 lg:grid-cols-4">
          {items.map((it) => {
            const iconBoxClass =
              it.tone === 'dark'
                ? 'bg-[#232226] text-white group-hover:bg-[#F37021]'
                : it.tone === 'orange'
                ? 'bg-[#FFF1E7] text-[#F37021] border border-[#F8C9A8] group-hover:bg-[#F37021] group-hover:text-white group-hover:border-[#F37021]'
                : 'bg-[#F5F3EF] text-[#232226] border border-[#E6E2DA] group-hover:bg-[#232226] group-hover:text-white group-hover:border-[#232226]';

            if (it.featured) {
              return (
                <div
                  key={it.path + it.title}
                  className="hw-card cursor-pointer col-span-2 lg:col-span-4 px-3.5 py-3 sm:p-4 md:p-5 flex items-center justify-between gap-3 group relative overflow-hidden"
                  style={{
                    background: 'linear-gradient(135deg, #FFFFFF 0%, #FAF9F6 100%)',
                    borderLeft: '4px solid #F37021',
                  }}
                  onClick={() => nav(it.path)}
                >
                  <div className="flex items-center gap-3 md:gap-4 min-w-0">
                    <div className={`card-icon-box flex-shrink-0 flex items-center justify-center w-10 h-10 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl text-[18px] sm:text-[20px] ${iconBoxClass}`}>
                      {it.icon}
                    </div>

                    <div className="min-w-0">
                      <div className="font-bold text-[#232226] text-[14.5px] sm:text-[16px] truncate group-hover:text-[#F37021] transition-colors">
                        {it.title}
                      </div>
                      <div className="text-[#64626A] text-[11.5px] sm:text-[13px] truncate mt-0.5">
                        {it.desc}
                      </div>
                    </div>
                  </div>

                  <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-[#F1EFEA] group-hover:bg-[#F37021] text-[#232226] group-hover:text-white flex items-center justify-center flex-shrink-0 transition-all duration-200">
                    <ArrowRightOutlined className="text-xs" />
                  </div>
                </div>
              );
            }

            return (
              <div
                key={it.path + it.title}
                className="hw-card cursor-pointer flex flex-col sm:flex-row items-start sm:items-center p-3 sm:p-4 gap-2 sm:gap-3.5 group"
                onClick={() => nav(it.path)}
              >
                <div className="w-full sm:w-auto flex items-center justify-between">
                  <div className={`card-icon-box flex-shrink-0 flex items-center justify-center w-9 h-9 sm:w-11 sm:h-11 rounded-xl sm:rounded-2xl text-[16px] sm:text-[18px] ${iconBoxClass}`}>
                    {it.icon}
                  </div>
                  {/* Mobile arrow: ẩn hẳn để tránh thừa mũi tên */}
                </div>

                <div className="flex-1 min-w-0 w-full">
                  <div className="font-bold text-[#232226] text-[13.5px] sm:text-[14.5px] truncate group-hover:text-[#F37021] transition-colors">
                    {it.title}
                  </div>
                  <div className="text-[#64626A] text-[11px] sm:text-[12.5px] truncate mt-0.5">
                    {it.desc}
                  </div>
                </div>

                <div className="hidden sm:flex w-8 h-8 rounded-full bg-[#F6F5F2] group-hover:bg-[#FFF1E7] items-center justify-center flex-shrink-0 transition-colors">
                  <ArrowRightOutlined className="text-[#9E9A93] group-hover:text-[#F37021] text-[11px]" />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}