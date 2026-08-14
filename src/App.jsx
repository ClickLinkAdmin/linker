import { BrowserRouter, Routes, Route, useParams, useNavigate } from 'react-router-dom';
import { useState, useEffect } from 'react';
import { createClient } from '@supabase/supabase-js';
import { DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors } from '@dnd-kit/core';
import { arrayMove, SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import './App.css';

const supabase = createClient('YOUR_SUPABASE_URL', 'YOUR_SUPABASE_ANON_KEY');

function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const navigate = useNavigate();

  const handleLogin = async () => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) alert(error.message);
    else navigate('/dashboard');
  };

  return (
    <div className="auth-wrapper"><div className="auth-card">
      <h2>Login</h2>
      <input placeholder="Email" value={email} onChange={e => setEmail(e.target.value)} className="auth-input" />
      <input type="password" placeholder="Password" value={password} onChange={e => setPassword(e.target.value)} className="auth-input" />
      <button onClick={handleLogin} className="auth-btn">Login</button>
      <p className="auth-switch">New here? <a href="/signup">Sign up</a></p>
    </div></div>
  );
}

function SignupPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const navigate = useNavigate();

  const handleSignup = async () => {
    const { error } = await supabase.auth.signUp({ email, password });
    if (error) alert(error.message);
    else { alert('Account created! Please login.'); navigate('/login'); }
  };

  return (
    <div className="auth-wrapper"><div className="auth-card">
      <h2>Sign up</h2>
      <input placeholder="Email" value={email} onChange={e => setEmail(e.target.value)} className="auth-input" />
      <input type="password" placeholder="Password" value={password} onChange={e => setPassword(e.target.value)} className="auth-input" />
      <button onClick={handleSignup} className="auth-btn">Sign up</button>
      <p className="auth-switch">Already have an account? <a href="/login">Login</a></p>
    </div></div>
  );
}

function SortableItem({ id, children }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });
  const style = { transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.5 : 1, touchAction: 'none', cursor: 'grab' };
  return <div ref={setNodeRef} style={style} {...attributes} {...listeners}>{children}</div>;
}

function Dashboard() {
  const [sections, setSections] = useState([]);
  const [plan, setPlan] = useState('free');
  const [newTitle, setNewTitle] = useState('');
  const [newUrl, setNewUrl] = useState('');
  const [newType, setNewType] = useState('button');
  const navigate = useNavigate();

  useEffect(() => { supabase.auth.getUser().then(({ data }) => { if (!data.user) navigate('/login'); }); }, []);

  const sensors = useSensors(useSensor(PointerSensor), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));
  const handleDragEnd = (event) => {
    const { active, over } = event;
    if (active.id !== over.id) {
      setSections((items) => {
        const oldIndex = items.findIndex((i) => i.id === active.id);
        const newIndex = items.findIndex((i) => i.id === over.id);
        return arrayMove(items, oldIndex, newIndex);
      });
    }
  };

  const addSection = () => {
    if (plan === 'free' && sections.length >= 4) return alert("Free plan allows max 4 sections. Upgrade to Pro!");
    if (!newTitle) return;
    setSections([...sections, { id: Date.now().toString(), title: newTitle, type: newType, url: newUrl || '#' }]);
    setNewTitle(''); setNewUrl('');
  };

  const removeSection = (id) => setSections(sections.filter(s => s.id !== id));

  const PreviewCard = () => (
    <div className="preview-card-dark">
      <div className="p-avatar">U</div>
      <h2 className="p-name">User</h2>
      <p className="p-bio">Digital Creator</p>
      <div className="p-buttons">
        {sections.map((s) => (
          <div key={s.id} className={s.type === 'button' ? 'p-btn' : 'p-embed'}>
            {s.type === 'button' ? s.title : <span className="p-embed-placeholder">{s.title} (🎬)</span>}
          </div>
        ))}
      </div>
    </div>
  );

  return (
    <div className="dashboard-container">
      <div className="dash-header"><h1>Linker</h1><button onClick={() => setPlan(plan === 'free' ? 'paid' : 'free')} className="plan-btn">{plan === 'free' ? 'Free Plan' : 'Pro Plan'}</button></div>
      <div className="dash-grid">
        <div className="dash-editor">
          <h3>Edit Sections</h3>
          <div className="input-group">
            <input placeholder="Title" value={newTitle} onChange={e => setNewTitle(e.target.value)} />
            <input placeholder="URL" value={newUrl} onChange={e => setNewUrl(e.target.value)} />
            <select value={newType} onChange={e => setNewType(e.target.value)}><option value="button">Button</option><option value="embed">Embed</option></select>
            <button onClick={addSection} className="add-btn">+ Add Section</button>
          </div>
          <div className="drag-area">
            <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
              <SortableContext items={sections.map(s => s.id)} strategy={verticalListSortingStrategy}>
                {sections.map((s) => (
                  <SortableItem key={s.id} id={s.id}>
                    <div className="section-row"><span className="drag-icon">⠿</span><span>{s.title}</span><button onClick={() => removeSection(s.id)} className="del-btn">Del</button></div>
                  </SortableItem>
                ))}
              </SortableContext>
            </DndContext>
          </div>
          <button className="save-btn" onClick={() => alert('Saved to DB (Will be connected soon)!')}>💾 Save & Publish</button>
        </div>
        <div className="dash-preview">
          <h3>Live Preview</h3>
          <PreviewCard />
        </div>
      </div>
    </div>
  );
}

function ViewerPage() {
  const { username } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchUser() {
      const { data: user, error } = await supabase.from('profiles').select('username, bio, sections').eq('username', username || 'test').single();
      if (error) setData({ username: username || 'User', bio: 'Creator & Builder', sections: [{ id: '1', title: 'Google', type: 'button', url: '#' }] });
      else setData(user);
      setLoading(false);
    } fetchUser();
  }, [username]);

  if (loading) return <div className="viewer-wrapper"><p>Loading...</p></div>;

  return (
    <div className="viewer-wrapper">
      <div className="viewer-container">
        <div className="profile-avatar"><div className="avatar-circle">{(data.username || 'U')[0].toUpperCase()}</div></div>
        <h2 className="profile-name">{data.username}</h2>
        <p className="profile-bio">{data.bio || 'Bio goes here'}</p>
        <div className="sections-container">
          {data.sections?.map((s) => (
            <div key={s.id} className="section-item">
              {s.type === 'button' && <a href={s.url} target="_blank" className="link-button viewer-btn">{s.title}</a>}
              {s.type === 'embed' && <div className="embed-box"><div className="embed-title">{s.title}</div><div className="embed-placeholder">🎬 / 🎵 Embedded Content</div></div>}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function App() {
  return (<BrowserRouter basename="/linker"><Routes>
    <Route path="/" element={<LoginPage />} />
    <Route path="/login" element={<LoginPage />} />
    <Route path="/signup" element={<SignupPage />} />
    <Route path="/dashboard" element={<Dashboard />} />
    <Route path="/:username" element={<ViewerPage />} />
  </Routes></BrowserRouter>);
}
export default App;
