import React from 'react';
import Landing from './Landing';
import TrialControlRoom from './TrialControlRoom';

const App: React.FC = () => {
  const isProduct = window.location.hash.includes('trial-control-room');
  return isProduct ? <TrialControlRoom /> : <Landing />;
};

export default App;
