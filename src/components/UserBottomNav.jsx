import { NavLink } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import './UserBottomNav.css';

export default function UserBottomNav() {
  const { user } = useAuth();

  // Hide bottom navigation bar for shop owners — features are in hamburger menu only
  if (user?.role === 'Owner') {
    return null;
  }

  const navItems = [
    { to: '/social', label: 'Social', icon: '/Icons/SOCIAL.svg', id: 'nav-tab-social' },
    { to: '/food', label: 'Food', icon: '/Icons/FOOD.svg', id: 'nav-tab-food' },
    { to: '/product', label: 'Product', icon: '/Icons/PRODUCT.svg', id: 'nav-tab-product' },
    { to: '/services', label: 'Services', icon: '/Icons/SERVICES.svg', id: 'nav-tab-services' },
    { to: '/connect', label: 'Connect', icon: '/Icons/CONNECT.svg', id: 'nav-tab-connect' },
  ];

  return (
    <nav className="user-bottom-nav" aria-label="Bottom Navigation">
      <div className="user-bottom-nav-inner">
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            id={item.id}
            className={({ isActive }) =>
              `nav-tab-item ${isActive ? 'active' : ''}`
            }
          >
            <div className="tab-box">
              <img src={item.icon} alt="" className="tab-icon" aria-hidden="true" />
              <span className="tab-label">{item.label}</span>
            </div>
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
