import React, { useState } from 'react';
import Landing from './Landing';
import Workspace from './Workspace';

const App: React.FC = () => {
  const [showWorkspace, setShowWorkspace] = useState(false);

  if (showWorkspace) {
    return <Workspace onBack={() => setShowWorkspace(false)} />;
  }
  return <Landing onEnter={() => setShowWorkspace(true)} />;
};

export default App;
