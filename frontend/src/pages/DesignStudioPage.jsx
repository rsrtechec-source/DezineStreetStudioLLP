import React, { useState, useEffect } from 'react';
import { Compass, Box } from 'lucide-react';
import TwoDStudio from '../components/TwoDStudio';
import ThreeCanvas from '../components/ThreeCanvas';
import { PageHeader } from '../components/UI';

export default function DesignStudioPage({ activeProject, initialMode = '2D', api, notify }) {
  const [mode, setMode] = useState(initialMode);
  const [fullProj, setFullProj] = useState(activeProject);
  const [liveLayout, setLiveLayout] = useState(null);

  useEffect(() => { setMode(initialMode); }, [initialMode]);

  useEffect(() => {
    if (!activeProject?.id) return;
    api(`/api/projects/${activeProject.id}`).then((data) => {
      setFullProj(data);
      setLiveLayout(data.designs?.[0]?.canvasData || null);
    }).catch(() => {});
  }, [activeProject?.id]);

  const handleSave = async (canvasData, title) => {
    if (!fullProj?.id) return;
    try {
      setLiveLayout(canvasData);
      await api(`/api/projects/${fullProj.id}/designs`, {
        method: 'POST',
        body: JSON.stringify({ roomId: fullProj.rooms?.[0]?.id, title, canvasData, status: 'SUBMITTED' })
      });
      notify('Design layout saved & synced with 3D model!');
    } catch (err) { notify(err.message, 'error'); }
  };

  if (!activeProject) {
    return <div className="card" style={{ textAlign: 'center', padding: 48 }}>Select a project from the top bar to open the 2D/3D Design Studio.</div>;
  }

  return (
    <div>
      <PageHeader
        title={mode === '3D' ? 'Interactive 3D Visualization Engine' : 'Interactive 2D Floor Plan Studio'}
        subtitle={`Synced geometry & dimensions for ${activeProject.name}`}
        actions={
          <div style={{ display: 'flex', border: '1px solid var(--border)', borderRadius: 10, overflow: 'hidden' }}>
            <button className={`btn btn-sm ${mode === '2D' ? 'btn-primary' : 'btn-secondary'}`} style={{ border: 'none', borderRadius: 0 }} onClick={() => setMode('2D')}>
              <Compass size={14} /> 2D Floor Planner
            </button>
            <button className={`btn btn-sm ${mode === '3D' ? 'btn-primary' : 'btn-secondary'}`} style={{ border: 'none', borderRadius: 0 }} onClick={() => setMode('3D')}>
              <Box size={14} /> 3D Walkthrough
            </button>
          </div>
        }
      />

      {mode === '2D' ? (
        <TwoDStudio
          project={fullProj}
          room={fullProj?.rooms?.[0]}
          initialLayout={liveLayout}
          designs={fullProj?.designs || []}
          onSaveLayout={handleSave}
          onSwitchTo3D={(data) => { setLiveLayout(data); setMode('3D'); }}
        />
      ) : (
        <ThreeCanvas
          roomName={fullProj?.rooms?.[0]?.name || fullProj?.name}
          layoutData={liveLayout || { roomLengthFt: fullProj?.rooms?.[0]?.lengthFt || 18, roomWidthFt: fullProj?.rooms?.[0]?.widthFt || 14, wallHeightFt: 10, items: [] }}
        />
      )}
    </div>
  );
}
