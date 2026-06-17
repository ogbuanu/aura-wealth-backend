import { RequestMethod } from '@nestjs/common';

export type RouteType = {
  name: string;
  path: string;
  method: RequestMethod;
};

/**
 * Central route registry.
 * All paths are expressed relative to the app root (no leading '/').
 * Controllers consume these via `@Post(route.auth.POSTsignup.path)` etc.
 * so path strings live in exactly one place.
 */
export const route = {
  auth: {
    POSTsignup:                { name: 'POSTsignup',                path: 'api/auth/signup',                    method: RequestMethod.POST },
    POSTsignin:                { name: 'POSTsignin',                path: 'api/auth/signin',                    method: RequestMethod.POST },
    POST2faGenerate:           { name: 'POST2faGenerate',           path: 'api/auth/2fa/generate',              method: RequestMethod.POST },
    POST2faVerify:             { name: 'POST2faVerify',             path: 'api/auth/2fa/verify',                method: RequestMethod.POST },
    POST2faDisable:            { name: 'POST2faDisable',            path: 'api/auth/2fa/disable',               method: RequestMethod.POST },
    POST2faSigninVerify:       { name: 'POST2faSigninVerify',       path: 'api/auth/2fa/signin-verify',         method: RequestMethod.POST },
    POSTforgotPassword:        { name: 'POSTforgotPassword',        path: 'api/auth/forgot-password',           method: RequestMethod.POST },
    POSTresetPassword:         { name: 'POSTresetPassword',         path: 'api/auth/reset-password',            method: RequestMethod.POST },
    POSTverifyEmail:           { name: 'POSTverifyEmail',           path: 'api/auth/verify-email',              method: RequestMethod.POST },
    POSTresendVerification:    { name: 'POSTresendVerification',    path: 'api/auth/resend-verification',       method: RequestMethod.POST },
    POSTchangePasswordRequest: { name: 'POSTchangePasswordRequest', path: 'api/auth/change-password/request',  method: RequestMethod.POST },
    POSTchangePasswordConfirm: { name: 'POSTchangePasswordConfirm', path: 'api/auth/change-password/confirm',  method: RequestMethod.POST },
  },
  kyc: {
    GETstatus:  { name: 'GETstatus',  path: 'api/kyc/status', method: RequestMethod.GET  },
    POSTsubmit: { name: 'POSTsubmit', path: 'api/kyc/submit', method: RequestMethod.POST },
  },
  dashboard: {
    GETme:                { name: 'GETme',                path: 'api/user/me',                      method: RequestMethod.GET   },
    GETopoverview:        { name: 'GETopoverview',        path: 'api/dashboard/overview',            method: RequestMethod.GET   },
    PUTsettingsUpdate:    { name: 'PUTsettingsUpdate',    path: 'api/dashboard/settings/update',     method: RequestMethod.PUT   },
    PATCHprofileUpdate:   { name: 'PATCHprofileUpdate',   path: 'api/dashboard/profile',             method: RequestMethod.PATCH },
    GETcloudinaryPrepare: { name: 'GETcloudinaryPrepare', path: 'api/dashboard/cloudinary/prepare',  method: RequestMethod.GET   },
  },
  finance: {
    POSTdepositStep1:  { name: 'POSTdepositStep1',  path: 'api/finance/deposit/step1-intake',  method: RequestMethod.POST },
    POSTdepositStep2:  { name: 'POSTdepositStep2',  path: 'api/finance/deposit/step2-confirm', method: RequestMethod.POST },
    GETdepositHistory: { name: 'GETdepositHistory', path: 'api/finance/deposit/history',       method: RequestMethod.GET  },
    POSTwithdraw:      { name: 'POSTwithdraw',       path: 'api/finance/withdraw',              method: RequestMethod.POST },
  },
  investment: {
    POSTallocate:     { name: 'POSTallocate',     path: 'api/investments/allocate',      method: RequestMethod.POST },
    POSTclaimOptions: { name: 'POSTclaimOptions', path: 'api/investments/claim-options', method: RequestMethod.POST },
  },
  referral: {
    GETstats:           { name: 'GETstats',           path: 'api/referrals/stats',           method: RequestMethod.GET  },
    POSTclaimMilestone: { name: 'POSTclaimMilestone', path: 'api/referrals/claim-milestone', method: RequestMethod.POST },
  },
  notifications: {
    GETall:       { name: 'GETall',       path: 'api/notifications',           method: RequestMethod.GET   },
    PATCHreadOne: { name: 'PATCHreadOne', path: 'api/notifications/:id/read',  method: RequestMethod.PATCH },
    PATCHreadAll: { name: 'PATCHreadAll', path: 'api/notifications/read-all',  method: RequestMethod.PATCH },
  },
};

/**
 * Returns every route that requires a valid JWT.
 * The AuthMiddleware is applied to exactly these routes in AppModule.
 *
 * NOTE: signup / signin / forgot-password / reset-password are intentionally
 * excluded — they must be reachable without a token.
 */
export function getPrivateRoutes(): RouteType[] {
  return [
    route.auth.POST2faGenerate,   // request 2FA setup OTP (authenticated)
    route.auth.POST2faVerify,     // verify setup OTP + enable 2FA (authenticated)
    route.auth.POST2faDisable,    // disable 2FA (authenticated)
    // verify-email and resend-verification are PUBLIC (user has no JWT yet)
    route.auth.POSTchangePasswordRequest,
    route.auth.POSTchangePasswordConfirm,
    ...Object.values(route.kyc),
    ...Object.values(route.dashboard),
    ...Object.values(route.finance),
    ...Object.values(route.investment),
    ...Object.values(route.referral),
    ...Object.values(route.notifications),
  ];
}
