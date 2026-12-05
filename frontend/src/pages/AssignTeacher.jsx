import { useState, useEffect } from 'react';
import api from '../services/api';
import { subjectLabel } from '../utils/subjectLabel';

function AssignTeacher() {
  const [users, setUsers] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [selectedUser, setSelectedUser] = useState('');
  const [selectedSubjects, setSelectedSubjects] = useState([]);
  const [message, setMessage] = useState('');

  const loadData = async () => {
    try {
      const [usersRes, subjectsRes] = await Promise.all([
        api.get('/api/users/all'),
        api.get('/api/subjects'),
      ]);
      setUsers(usersRes.data);
      setSubjects(subjectsRes.data);
    } catch {
      setMessage('Could not load data.');
    }
  };

  useEffect(() => { loadData(); }, []);

  // NEW: picking a user pre-ticks the subjects they ALREADY teach.
  // (Saving replaces the whole list, so this stops old subjects being lost.)
  const pickUser = (id) => {
    setSelectedUser(id);
    const user = users.find((u) => String(u.id) === id);
    setSelectedSubjects(user?.subjects ? user.subjects.map((s) => s.id) : []);
  };

  const toggleSubject = (id) => {
    setSelectedSubjects((prev) =>
      prev.includes(id) ? prev.filter((s) => s !== id) : [...prev, id]
    );
  };

  const assign = async () => {
    if (!selectedUser || selectedSubjects.length === 0) {
      setMessage('Pick a user and at least one subject.');
      return;
    }
    try {
      await api.post('/api/users/assign-teacher', {
        userId: parseInt(selectedUser),
        subjectIds: selectedSubjects,
      });
      setMessage('Teacher assigned successfully!');
      setSelectedUser(''); setSelectedSubjects([]);
      loadData();
    } catch {
      setMessage('Failed to assign teacher.');
    }
  };

  // NEW: group subjects by "School · Class" so same-name subjects are easy to tell apart.
  // className comes from the backend, e.g. "LPSC(ICSE,ISC) · VII".
  const groups = {};
  subjects.forEach((s) => {
    const key = s.className || 'No class set';
    (groups[key] = groups[key] || []).push(s);
  });
  const groupNames = Object.keys(groups).sort();

  return (
    <div className="page">
      <h2>Assign Teacher</h2>
      <div className="card" style={{ maxWidth: '100%' }}>
        <h3>Promote a user to Teacher</h3>

        <select className="input" value={selectedUser} onChange={(e) => pickUser(e.target.value)}>
          <option value="">Select User</option>
          {users.filter((u) => u.role !== 'ADMIN').map((u) => (
            <option key={u.id} value={u.id}>{u.name} ({u.email}) — {u.role}</option>
          ))}
        </select>

        <p style={{ margin: '12px 0 8px', fontWeight: 500 }}>
          Assign subjects ({selectedSubjects.length} selected):
        </p>

        {/* One row per School · Class, with its subjects as buttons */}
        {groupNames.map((g) => (
          <div key={g} style={{ marginBottom: '14px' }}>
            <p style={{ margin: '0 0 6px', color: '#444', fontSize: '14px', fontWeight: 600 }}>{g}</p>
            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
              {groups[g].map((s) => (
                <button
                  key={s.id}
                  className={selectedSubjects.includes(s.id) ? 'btn' : 'btn btn-secondary'}
                  onClick={() => toggleSubject(s.id)}
                >
                  {s.name}
                </button>
              ))}
            </div>
          </div>
        ))}

        <button className="btn" onClick={assign}>Assign as Teacher</button>
        {message && <p className="message">{message}</p>}
      </div>

      <h3 style={{ marginTop: '32px' }}>All Users</h3>
      <div className="card table-wrap" style={{ maxWidth: '100%' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ textAlign: 'left', borderBottom: '2px solid #eee' }}>
              <th style={{ padding: '8px' }}>Name</th>
              <th style={{ padding: '8px' }}>Email</th>
              <th style={{ padding: '8px' }}>Role</th>
              <th style={{ padding: '8px' }}>Teaches</th>{/* NEW */}
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id} style={{ borderBottom: '1px solid #f0f0f0' }}>
                <td style={{ padding: '8px' }}>{u.name}</td>
                <td style={{ padding: '8px' }}>{u.email}</td>
                <td style={{ padding: '8px' }}>{u.role}</td>
                {/* NEW: a teacher's subjects with school and class */}
                <td style={{ padding: '8px', fontSize: '14px', color: '#555' }}>
                  {u.role === 'TEACHER' && u.subjects?.length
                    ? u.subjects.map((s) => subjectLabel(s)).join(', ')
                    : '—'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default AssignTeacher;