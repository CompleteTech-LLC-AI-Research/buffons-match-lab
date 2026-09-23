"""Independent NumPy / SciPy / mpmath validation. Optional, not an application dependency.
Install numpy scipy mpmath, run `npm run validate`, then `python scripts/verify_independent.py`.
"""
import json, math, pathlib, platform
import numpy as np
import scipy
from scipy.stats import beta, chi2, ks_2samp
import mpmath as mp
ROOT=pathlib.Path(__file__).resolve().parents[1]
mp.mp.dps=90
fixtures=json.loads((ROOT/'validation/independent-fixtures.json').read_text())
checks=[]
for f in fixtures:
    n=int(f['n']); c=int(f['c']); p=mp.mpf(c)/n
    if f['method']=='clopper-pearson':
        low=0.0 if c==0 else beta.ppf(.025,c,n-c+1)
        high=1.0 if c==n else beta.ppf(.975,c+1,n-c)
        err=max(abs(float(f['low'])-low),abs(float(f['high'])-high)); assert err<2e-9,(f,err)
    else:
        z=mp.sqrt(2)*mp.erfinv(mp.mpf('.95')); z2=z*z
        center=(p+z2/(2*n))/(1+z2/n)
        half=z*mp.sqrt(p*(1-p)/n+z2/(4*n*n))/(1+z2/n)
        low=mp.mpf(0) if c==0 else center-half;high=mp.mpf(1) if c==n else center+half
        err=max(abs(mp.mpf(f['low'])-low),abs(mp.mpf(f['high'])-high))
        # z95 is pinned at finite decimal precision; allow 2e-15 of interval width plus final decimal truncation.
        assert err < (high-low)*mp.mpf('2e-15')+mp.mpf('1e-65'),(f,err)
    s=f['summary']
    if c>0: assert abs(mp.mpf(s['pi'])-mp.mpf(n)/c)<mp.mpf('1e-59')
    else: assert s['pi'] is None and s['ciHigh'] is None
    checks.append({'n':str(n),'c':str(c),'method':f['method'],'maximum_probability_interval_error':str(err),'passed':True})
independent=[]
for ratio in [.1,.25,.5,.75,1,2,5]:
    rng=np.random.default_rng(37291+int(ratio*1000)); n=1_000_000
    distances=rng.uniform(0,.5,n); angles=rng.uniform(0,np.pi,n)
    hits=int(np.count_nonzero(distances <= ratio/2*np.sin(angles)))
    theoretical=(2*ratio if ratio<=1 else 2*(ratio-math.sqrt(ratio*ratio-1)+math.acos(1/ratio)))/math.pi
    z=(hits-n*theoretical)/math.sqrt(n*theoretical*(1-theoretical)); assert abs(z)<6
    independent.append({'ratio':ratio,'n':n,'crossings':hits,'z':z,'rng':'NumPy PCG64, independent implementation','passed':True})
study=json.loads((ROOT/'validation/cross-backend-study.json').read_text())
a=[int(r['crossings']) for r in study['distributions']['explicit']['replicates']]
b=[int(r['crossings']) for r in study['distributions']['aggregate']['replicates']]
ks=ks_2samp(a,b,method='asymp'); assert ks.pvalue>.001,ks
out={'python':platform.python_version(),'numpy':np.__version__,'scipy':scipy.__version__,'mpmath':mp.__version__,'probabilityIntervalChecks':checks,'independentGeometricChecks':independent,'crossBackendKS':{'statistic':float(ks.statistic),'pvalue':float(ks.pvalue),'interpretation':'Discrete outcomes: asymptotic two-sample KS is a conservative diagnostic here, not proof of distributional equality.'},'passed':True}
(ROOT/'validation/independent-verification.json').write_text(json.dumps(out,indent=2)+'\n')
print(f'{len(checks)} independent interval/estimator checks passed; {len(independent)} million-trial geometric checks passed; cross-backend KS p={ks.pvalue:.5f}.')
