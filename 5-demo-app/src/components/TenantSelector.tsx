import { useState } from 'react';

export default function TenantSelector() {
  const [tenant, setTenant] = useState('1');

  return (
    <div style={{ display: 'flex', gap: '10px', marginBottom: '20px', justifyContent: 'center' }}>
      <button 
        className={`tenant-btn ${tenant === '1' ? 'active' : ''}`}
        onClick={() => setTenant('1')}
      >
        Loại 1: Backend
      </button>
      <button 
        className={`tenant-btn ${tenant === '2' ? 'active' : ''}`}
        onClick={() => setTenant('2')}
      >
        Loại 2: BaaS
      </button>
      <button 
        className={`tenant-btn ${tenant === '3' ? 'active' : ''}`}
        onClick={() => setTenant('3')}
      >
        Loại 3: SDK
      </button>
    </div>
  );
}