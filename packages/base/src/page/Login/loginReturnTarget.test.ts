import {
  OPEN_CLOUD_BEAVER_URL_PARAM_NAME,
  ROUTE_PATHS
} from '@actiontech/dms-kit';
import {
  buildWorkbenchFullPageUrl,
  decodeLoginTarget,
  isSameOriginWorkbenchTarget,
  navigateAfterLoginSuccess
} from './loginReturnTarget';

describe('loginReturnTarget', () => {
  const originLocation = window.location;

  beforeEach(() => {
    Object.defineProperty(window, 'location', {
      configurable: true,
      writable: true,
      value: {
        href: 'http://localhost/login',
        hash: ''
      }
    });
  });

  afterEach(() => {
    Object.defineProperty(window, 'location', {
      configurable: true,
      writable: true,
      value: originLocation
    });
  });

  it('decodeLoginTarget keeps existing decode step', () => {
    expect(decodeLoginTarget('/odc_query')).toBe('/odc_query');
    expect(decodeLoginTarget('%2Fodc_query')).toBe('/odc_query');
  });

  it('isSameOriginWorkbenchTarget matches /odc_query and subpaths', () => {
    expect(isSameOriginWorkbenchTarget('/odc_query')).toBe(true);
    expect(isSameOriginWorkbenchTarget('/odc_query/')).toBe(true);
    expect(
      isSameOriginWorkbenchTarget('/odc_query/#/sqlworkspace?foo=bar')
    ).toBe(true);
    expect(isSameOriginWorkbenchTarget('/index1')).toBe(false);
    expect(isSameOriginWorkbenchTarget('//evil.com')).toBe(false);
    expect(isSameOriginWorkbenchTarget('https://evil.com/odc_query')).toBe(
      false
    );
  });

  it('buildWorkbenchFullPageUrl appends current hash only when decoded has none', () => {
    expect(buildWorkbenchFullPageUrl('/odc_query', '')).toBe('/odc_query');
    expect(buildWorkbenchFullPageUrl('/odc_query', '#/sqlworkspace')).toBe(
      '/odc_query#/sqlworkspace'
    );
    expect(
      buildWorkbenchFullPageUrl('/odc_query/#/sqlworkspace', '#/ignored')
    ).toBe('/odc_query/#/sqlworkspace');
    expect(
      buildWorkbenchFullPageUrl(
        '/odc_query/#/sqlworkspace?foo=bar',
        '#/ignored'
      )
    ).toBe('/odc_query/#/sqlworkspace?foo=bar');
    expect(
      buildWorkbenchFullPageUrl('/odc_query/', '#/sqlworkspace?foo=bar')
    ).toBe('/odc_query/#/sqlworkspace?foo=bar');
  });

  it('navigateAfterLoginSuccess keeps hash and query already in workbench target', () => {
    const navigate = jest.fn();
    const workbenchTarget = '/odc_query/#/sqlworkspace?foo=bar';
    navigateAfterLoginSuccess(encodeURIComponent(workbenchTarget), navigate);
    expect(window.location.href).toBe(workbenchTarget);
    expect(window.location.href).toContain('#/sqlworkspace');
    expect(window.location.href).toContain('foo=bar');
    expect(navigate).not.toHaveBeenCalled();
  });

  it('navigateAfterLoginSuccess appends current login hash when target has none', () => {
    const navigate = jest.fn();
    Object.defineProperty(window, 'location', {
      configurable: true,
      writable: true,
      value: {
        href: 'http://localhost/login?target=%2Fodc_query%2F',
        hash: '#/sqlworkspace?foo=bar'
      }
    });
    navigateAfterLoginSuccess('/odc_query/', navigate);
    expect(window.location.href).toBe('/odc_query/#/sqlworkspace?foo=bar');
    expect(navigate).not.toHaveBeenCalled();
  });

  it('navigateAfterLoginSuccess opens workbench with full page and skips navigate', () => {
    const navigate = jest.fn();
    navigateAfterLoginSuccess('/odc_query', navigate);
    expect(window.location.href).toBe('/odc_query');
    expect(navigate).not.toHaveBeenCalled();
  });

  it('navigateAfterLoginSuccess keeps default home when target is missing', () => {
    const navigate = jest.fn();
    navigateAfterLoginSuccess(undefined, navigate);
    expect(navigate).toHaveBeenCalledWith(ROUTE_PATHS.BASE.HOME);
    expect(window.location.href).toBe('http://localhost/login');
  });

  it('navigateAfterLoginSuccess does not assign location.href when target is //evil.com', () => {
    const navigate = jest.fn();
    navigateAfterLoginSuccess(encodeURIComponent('//evil.com'), navigate);
    expect(window.location.href).toBe('http://localhost/login');
    expect(window.location.href).not.toBe('//evil.com');
    expect(navigate).toHaveBeenCalledWith(ROUTE_PATHS.BASE.HOME);
    expect(navigate).not.toHaveBeenCalledWith('//evil.com');
  });

  it('navigateAfterLoginSuccess does not assign location.href when target is https://evil.com/odc_query', () => {
    const navigate = jest.fn();
    navigateAfterLoginSuccess(
      encodeURIComponent('https://evil.com/odc_query'),
      navigate
    );
    expect(window.location.href).toBe('http://localhost/login');
    expect(window.location.href).not.toBe('https://evil.com/odc_query');
    expect(navigate).toHaveBeenCalledWith(ROUTE_PATHS.BASE.HOME);
    expect(navigate).not.toHaveBeenCalledWith('https://evil.com/odc_query');
  });

  it('navigateAfterLoginSuccess keeps default home when decode fails', () => {
    const navigate = jest.fn();
    navigateAfterLoginSuccess('%E0%A4%A', navigate);
    expect(navigate).toHaveBeenCalledWith(ROUTE_PATHS.BASE.HOME);
    expect(window.location.href).toBe('http://localhost/login');
  });

  it('navigateAfterLoginSuccess keeps default home when decoded target is empty', () => {
    const navigate = jest.fn();
    navigateAfterLoginSuccess('', navigate);
    expect(navigate).toHaveBeenCalledWith(ROUTE_PATHS.BASE.HOME);
    expect(window.location.href).toBe('http://localhost/login');
  });

  it('navigateAfterLoginSuccess keeps navigate for ordinary DMS route /index1 and does not open /odc_query', () => {
    const navigate = jest.fn();
    const loginHref = 'http://localhost/login';
    navigateAfterLoginSuccess(encodeURIComponent('/index1'), navigate);
    expect(navigate).toHaveBeenCalledWith('/index1');
    expect(navigate).not.toHaveBeenCalledWith('/odc_query');
    expect(window.location.href).toBe(loginHref);
    expect(window.location.href).not.toBe('/odc_query');
  });

  it('navigateAfterLoginSuccess keeps navigate for /sql_query and does not open /odc_query', () => {
    const navigate = jest.fn();
    const loginHref = 'http://localhost/login';
    navigateAfterLoginSuccess(encodeURIComponent('/sql_query'), navigate);
    expect(navigate).toHaveBeenCalledWith('/sql_query');
    expect(navigate).not.toHaveBeenCalledWith('/odc_query');
    expect(window.location.href).toBe(loginHref);
    expect(window.location.href).not.toBe('/odc_query');
  });

  it('navigateAfterLoginSuccess keeps CloudBeaver branch when path ends with cloud-beaver', () => {
    const navigate = jest.fn();
    const loginHref = 'http://localhost/login';
    const cloudBeaverPath = '/project/700300/cloud-beaver';
    navigateAfterLoginSuccess(encodeURIComponent(cloudBeaverPath), navigate);
    expect(navigate).toHaveBeenCalledWith(
      `${cloudBeaverPath}?${OPEN_CLOUD_BEAVER_URL_PARAM_NAME}=true`
    );
    expect(navigate).not.toHaveBeenCalledWith('/odc_query');
    expect(window.location.href).toBe(loginHref);
    expect(window.location.href).not.toBe('/odc_query');
  });
});
