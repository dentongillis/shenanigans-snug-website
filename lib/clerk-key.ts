/** Clerk's publishable key is meant to be public. It names the pub's sign-in project and nothing more. */
export const CLERK_KEY = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY || 'pk_test_cG9ldGljLW1vY2Nhc2luLTkyMjAuY2xlcmsuYWNjb3VudHMuZGV2JA';
export const CLERK_DOMAIN = atob(CLERK_KEY.split('_')[2]).replace(/\$$/, '');
