function AppLayout({ children, className = '' }) {
  return (
    <main className={`min-h-screen px-5 py-8 sm:px-8 ${className}`}>
      {children}
    </main>
  )
}

export default AppLayout
