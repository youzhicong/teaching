// 公开课堂独立挂载，管理页面仍由 Bell Plus 的菜单和权限守卫接管。
if (
  import.meta.env.MODE === 'classroom' ||
  location.pathname === import.meta.env.BASE_URL
) {
  void import('./lab/main');
} else {
  void import('./main');
}
