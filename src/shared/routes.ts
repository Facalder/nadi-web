export const ROUTES = {
  HOME: '/',
  LOGIN: '/login',
  REGISTER: '/register',
  VERIFY_EMAIL: '/verify-email',
  FORGOT_PASSWORD: '/forgot-password',
  RESET_PASSWORD: '/reset-password',
  CHANGE_PASSWORD: '/change-password',
  ONBOARDING: '/onboarding',
  DASHBOARD: '/dashboard',
  POS: '/pos',
  KITCHEN: '/kitchen',
  ADMIN: '/admin'
} as const

export const API_ROUTES = {
  HEALTH: '/health',
  AUTH: '/auth',
  WORKSPACES: '/workspaces',
  ROLES: '/roles',
  MEMBERS: '/members',
  GOVERNANCE: '/governance',
  TRASH: '/trash',
  CATALOG: '/catalog',
  CUSTOMERS: '/customers',
  POS: '/pos',
  IMPORTS: '/imports',
  FORECAST: '/forecast',
  HITL: '/hitl',
  ADMIN: '/admin'
} as const
