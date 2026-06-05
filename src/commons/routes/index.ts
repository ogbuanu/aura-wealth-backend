import { RequestMethod } from '@nestjs/common';

export type RouteType = {
  name: string;
  path: string;
  method: RequestMethod;
};

export const route = {
  auth: {
    POSTsignup:       { name: 'POSTsignup',       path: 'api/auth/signup',        method: RequestMethod.POST },
    POSTsignin:       { name: 'POSTsignin',        path: 'api/auth/signin',        method: RequestMethod.POST },
    POST2faGenerate:  { name: 'POST2faGenerate',   path: 'api/auth/2fa/generate',  method: RequestMethod.POST },
    POST2faVerify:    { name: 'POST2faVerify',      path: 'api/auth/2fa/verify',    method: RequestMethod.POST },
  },
  kyc: {
    GETstatus:   { name: 'GETstatus',   path: 'api/kyc/status',  method: RequestMethod.GET  },
    POSTsubmit:  { name: 'POSTsubmit',  path: 'api/kyc/submit',  method: RequestMethod.POST },
  },
  dashboard: {
    GETopoverview:      { name: 'GETopoverview',      path: 'api/dashboard/overview',        method: RequestMethod.GET },
    PUTsettingsUpdate:  { name: 'PUTsettingsUpdate',  path: 'api/dashboard/settings/update', method: RequestMethod.PUT },
  },
  finance: {
    POSTdepositStep1:   { name: 'POSTdepositStep1',   path: 'api/finance/deposit/step1-intake',   method: RequestMethod.POST },
    POSTdepositStep2:   { name: 'POSTdepositStep2',   path: 'api/finance/deposit/step2-confirm',  method: RequestMethod.POST },
    GETdepositHistory:  { name: 'GETdepositHistory',  path: 'api/finance/deposit/history',        method: RequestMethod.GET  },
    POSTwithdraw:       { name: 'POSTwithdraw',        path: 'api/finance/withdraw',               method: RequestMethod.POST },
  },
  investment: {
    POSTallocate:      { name: 'POSTallocate',      path: 'api/investments/allocate',      method: RequestMethod.POST },
    POSTclaimOptions:  { name: 'POSTclaimOptions',  path: 'api/investments/claim-options', method: RequestMethod.POST },
  },
  referral: {
    GETstats:           { name: 'GETstats',           path: 'api/referrals/stats',           method: RequestMethod.GET  },
    POSTclaimMilestone: { name: 'POSTclaimMilestone', path: 'api/referrals/claim-milestone', method: RequestMethod.POST },
  },
};

export function getPrivateRoutes(): RouteType[] {
  return [
    ...Object.values(route.kyc),
    ...Object.values(route.dashboard),
    ...Object.values(route.finance),
    ...Object.values(route.investment),
    ...Object.values(route.referral),
  ];
}
