import { useEffect, useRef, useState } from 'react';
import { useApp } from '../store/store';

export function Boot() {
  const { loadingText } = useApp();
  const [dots, setDots] = useState('');
  useEffect(() => {
    const t = setInterval(() => setDots((d) => (d.length >= 3 ? '' : d + '.')), 420);
    return () => clearInterval(t);
  }, []);
  return (
    <div className="boot">
      <div className="boot-inner">
        <div className="boot-logo">APEX DRIFT</div>
        <div className="boot-bar">
          <i />
        </div>
        <div className="boot-text">{loadingText}{dots}</div>
      </div>
    </div>
  );
}
