function Dashboard() {
  const user = JSON.parse(localStorage.getItem('user') || '{}');

  return (
    <main className="min-h-screen flex flex-col items-center justify-center gap-2 bg-slate-50 px-4 text-slate-900">
      <h1 className="text-3xl font-bold">Welcome{user.name ? `, ${user.name}` : ''}</h1>
      {user.email && <p className="text-slate-600">{user.email}</p>}
    </main>
  );
}

export default Dashboard;