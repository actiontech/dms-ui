import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { useDispatch } from 'react-redux';
import { useNavigate, useSearchParams } from 'react-router-dom';
import MockDate from 'mockdate';
import { baseSuperRender } from '../../testUtils/superRender';
import dms from '@actiontech/shared/lib/testUtil/mockApi/base/global';
import {
  oauth2Tips,
  UserInfo,
  mockVerifyLoginData
} from '@actiontech/shared/lib/testUtil/mockApi/base/global/data';
import { getBySelector } from '@actiontech/shared/lib/testUtil/customQuery';
import { createSpySuccessResponse } from '@actiontech/shared/lib/testUtil/mockApi';
import { eventEmitter } from '@actiontech/dms-kit/es/utils/EventEmitter';
import Login from '.';
import { SystemRole } from '@actiontech/dms-kit';
import {
  OPEN_CLOUD_BEAVER_URL_PARAM_NAME,
  ROUTE_PATHS
} from '@actiontech/dms-kit';
import {
  ignoreConsoleErrors,
  UtilsConsoleErrorStringsEnum
} from '@actiontech/shared/lib/testUtil/common';
import system from '@actiontech/shared/lib/testUtil/mockApi/base/system';
import sms from '@actiontech/shared/lib/testUtil/mockApi/base/sms';
import { mockUseSessionUser } from '../../testUtils/mockHooks/mockUseSessionUser';
import { mockUseNavigateToWorkbench } from '../../testUtils/mockHooks/mockUseNavigateToWorkbench';

jest.mock('react-router-dom', () => {
  return {
    ...jest.requireActual('react-router-dom'),
    useNavigate: jest.fn(),
    useSearchParams: jest.fn()
  };
});

jest.mock('react-redux', () => ({
  ...jest.requireActual('react-redux'),
  useDispatch: jest.fn()
}));

describe('page/Login-ee', () => {
  const dispatchSpy = jest.fn();
  const navigateSpy = jest.fn();
  const assignMock = jest.fn();
  const useSearchParamsSpy: jest.Mock = useSearchParams as jest.Mock;
  const getSessionUserInfoAsyncSpy = jest.fn(() => Promise.resolve(false));
  const navigateToWorkbenchAsyncSpy = jest.fn(() => Promise.resolve(undefined));
  const getAvailabilityZoneTipsAsyncSpy = jest.fn(() => Promise.resolve([]));
  let requestGetOauth2Tip: jest.SpyInstance;
  let requestGetLoginBasicConfig: jest.SpyInstance;
  let verifyUserLoginSpy: jest.SpyInstance;
  let sendSmsCodeSpy: jest.SpyInstance;

  ignoreConsoleErrors([
    UtilsConsoleErrorStringsEnum.UNCONNECTED_FORM_COMPONENT
  ]);

  const customRender = (params = {}) => {
    return baseSuperRender(<Login />, undefined, { initStore: params });
  };

  beforeEach(() => {
    (useDispatch as jest.Mock).mockImplementation(() => dispatchSpy);
    (useNavigate as jest.Mock).mockImplementation(() => navigateSpy);
    jest.useFakeTimers();
    useSearchParamsSpy.mockReturnValue([new URLSearchParams()]);
    MockDate.set('2023-12-19 12:00:00');
    requestGetOauth2Tip = dms.getOauth2Tips();
    requestGetLoginBasicConfig = system.getLoginTips();
    verifyUserLoginSpy = dms.verifyUserLogin();
    sendSmsCodeSpy = sms.sendSmsCode();
    dms.mockAllApi();

    getSessionUserInfoAsyncSpy
      .mockClear()
      .mockImplementation(() => Promise.resolve(false));
    getAvailabilityZoneTipsAsyncSpy
      .mockClear()
      .mockImplementation(() => Promise.resolve([]));
    navigateToWorkbenchAsyncSpy
      .mockClear()
      .mockImplementation(() => Promise.resolve(undefined));

    mockUseSessionUser({
      getSessionUserInfoAsync: getSessionUserInfoAsyncSpy
    });
    mockUseNavigateToWorkbench({
      navigateToWorkbenchAsync: navigateToWorkbenchAsyncSpy,
      getAvailabilityZoneTipsAsync: getAvailabilityZoneTipsAsyncSpy
    });
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.clearAllMocks();
    jest.clearAllTimers();
    assignMock.mockClear();
    cleanup();
    MockDate.reset();
  });

  it('render login snap', async () => {
    const { baseElement } = customRender();
    await act(async () => jest.advanceTimersByTime(0));
    expect(requestGetOauth2Tip).toHaveBeenCalledTimes(1);
    expect(requestGetLoginBasicConfig).toHaveBeenCalledTimes(1);

    await act(async () => jest.advanceTimersByTime(3300));

    // Should show tabs when OAuth2 is enabled
    expect(screen.queryByText('第三方登录')).toBeInTheDocument();
    expect(screen.queryByText('本地登录')).toBeInTheDocument();

    // Should show OAuth2 login form by default
    expect(screen.queryByText(oauth2Tips.login_tip!)).toBeInTheDocument();
    const oauth2LoginBtn = getBySelector('.oauth2-login-btn', baseElement);
    expect(oauth2LoginBtn).toHaveAttribute('href', '/v1/dms/oauth2/link');

    // Switch to local login tab
    fireEvent.click(screen.getByText('本地登录'));
    await act(async () => jest.advanceTimersByTime(100));

    expect(screen.queryByText('已阅读并同意')).toBeInTheDocument();
    expect(screen.queryByText('用户协议')).toBeInTheDocument();
    expect(baseElement).toMatchSnapshot();
  });

  it('render login when return no auth', async () => {
    requestGetOauth2Tip.mockImplementation(() =>
      createSpySuccessResponse({
        data: {
          enable_oauth2: false,
          login_tip: 'Login no Oauth2'
        }
      })
    );

    requestGetLoginBasicConfig.mockImplementation(() =>
      createSpySuccessResponse({
        data: {
          login_button_text: '登录',
          disable_user_pwd_login: false
        }
      })
    );

    const { baseElement } = customRender();
    await act(async () => jest.advanceTimersByTime(0));
    expect(requestGetOauth2Tip).toHaveBeenCalledTimes(1);
    await act(async () => jest.advanceTimersByTime(3300));

    // Should not show tabs when OAuth2 is disabled
    expect(screen.queryByText('第三方登录')).not.toBeInTheDocument();
    expect(screen.queryByText('本地登录')).not.toBeInTheDocument();

    // Should show login form directly
    expect(requestGetLoginBasicConfig).toHaveBeenCalledTimes(1);

    fireEvent.change(getBySelector('#username', baseElement), {
      target: {
        value: 'admin'
      }
    });
    await act(async () => jest.advanceTimersByTime(300));
    fireEvent.change(getBySelector('#password', baseElement), {
      target: {
        value: 'admin'
      }
    });
    await act(async () => jest.advanceTimersByTime(300));
    fireEvent.click(getBySelector('#userAgreement', baseElement));
    await act(async () => jest.advanceTimersByTime(300));
    fireEvent.click(screen.getByText('登 录'));
    await act(async () => jest.advanceTimersByTime(300));
    expect(screen.queryByText('请先阅读并同意用户协议')).toBeInTheDocument();
    expect(baseElement).toMatchSnapshot();
  });

  it('render login when two_factor_enabled is true', async () => {
    const requestLogin = dms.addSession();
    verifyUserLoginSpy.mockImplementation(() =>
      createSpySuccessResponse({
        data: {
          ...mockVerifyLoginData,
          two_factor_enabled: true
        }
      })
    );
    requestGetLoginBasicConfig.mockImplementation(() =>
      createSpySuccessResponse({
        data: {
          login_button_text: '登录',
          disable_user_pwd_login: false
        }
      })
    );
    const { baseElement } = customRender();
    await act(async () => jest.advanceTimersByTime(0));
    expect(requestGetOauth2Tip).toHaveBeenCalledTimes(1);
    await act(async () => jest.advanceTimersByTime(3300));

    // Switch to local login tab
    fireEvent.click(screen.getByText('本地登录'));
    await act(async () => jest.advanceTimersByTime(100));

    fireEvent.change(getBySelector('#username', baseElement), {
      target: {
        value: 'admin'
      }
    });
    await act(async () => jest.advanceTimersByTime(300));
    fireEvent.change(getBySelector('#password', baseElement), {
      target: {
        value: 'admin'
      }
    });
    await act(async () => jest.advanceTimersByTime(0));
    fireEvent.click(screen.getByText('登 录'));
    await act(async () => jest.advanceTimersByTime(300));
    expect(verifyUserLoginSpy).toHaveBeenCalledTimes(1);
    expect(verifyUserLoginSpy).toHaveBeenCalledWith({
      session: {
        username: 'admin',
        password: 'admin'
      }
    });
    await act(async () => jest.advanceTimersByTime(3000));
    expect(baseElement).toMatchSnapshot();
    expect(screen.getByText('发送验证码')).toBeInTheDocument();
    fireEvent.click(screen.getByText('发送验证码'));
    await act(async () => jest.advanceTimersByTime(3000));
    expect(sendSmsCodeSpy).toHaveBeenCalledTimes(1);

    fireEvent.change(getBySelector('#verificationCode'), {
      target: {
        value: '1234'
      }
    });
    await act(async () => jest.advanceTimersByTime(0));
    fireEvent.click(screen.getByText('验 证'));
    await act(async () => jest.advanceTimersByTime(3000));
    expect(requestLogin).toHaveBeenCalledTimes(1);
    expect(requestLogin).toHaveBeenCalledWith({
      session: {
        username: 'admin',
        password: 'admin',
        verify_code: '1234'
      }
    });
    await act(async () => jest.advanceTimersByTime(3000));
    expect(dispatchSpy).toHaveBeenCalledTimes(3);
    expect(dispatchSpy).toHaveBeenNthCalledWith(1, {
      type: 'user/updateIsLoggingIn',
      payload: true
    });
    expect(dispatchSpy).toHaveBeenNthCalledWith(2, {
      type: 'user/updateToken',
      payload: {
        token: `Bearer ${UserInfo.token}`
      }
    });
    expect(dispatchSpy).toHaveBeenNthCalledWith(3, {
      type: 'user/updateIsLoggingIn',
      payload: false
    });
    expect(getSessionUserInfoAsyncSpy).toHaveBeenCalledTimes(1);
    expect(navigateSpy).toHaveBeenCalledWith(ROUTE_PATHS.BASE.HOME);
  });

  describe('render login success when has location search val', () => {
    beforeEach(() => {
      requestGetOauth2Tip.mockImplementation(() =>
        createSpySuccessResponse({
          data: {
            enable_oauth2: true,
            login_tip: 'Login With Oauth2'
          }
        })
      );

      requestGetLoginBasicConfig.mockImplementation(() =>
        createSpySuccessResponse({
          data: {
            login_button_text: '登录',
            disable_user_pwd_login: false
          }
        })
      );
    });

    it('render with other search val', async () => {
      const requestLogin = dms.addSession();
      useSearchParamsSpy.mockReturnValue([
        new URLSearchParams({
          target: encodeURIComponent('/index1')
        })
      ]);

      const { baseElement } = customRender();
      await act(async () => jest.advanceTimersByTime(0));
      expect(requestGetOauth2Tip).toHaveBeenCalledTimes(1);
      await act(async () => jest.advanceTimersByTime(3300));

      // Switch to local login tab
      fireEvent.click(screen.getByText('本地登录'));
      await act(async () => jest.advanceTimersByTime(100));

      fireEvent.change(getBySelector('#username', baseElement), {
        target: {
          value: 'admin1'
        }
      });
      await act(async () => jest.advanceTimersByTime(300));
      fireEvent.change(getBySelector('#password', baseElement), {
        target: {
          value: 'admin1'
        }
      });
      await act(async () => jest.advanceTimersByTime(300));
      fireEvent.click(screen.getByText('登 录'));
      await act(async () => jest.advanceTimersByTime(300));
      expect(baseElement).toMatchSnapshot();
      expect(verifyUserLoginSpy).toHaveBeenCalledTimes(1);
      await act(async () => jest.advanceTimersByTime(3000));
      expect(requestLogin).toHaveBeenCalledTimes(1);
      expect(requestLogin).toHaveBeenCalledWith({
        session: {
          username: 'admin1',
          password: 'admin1'
        }
      });
      await act(async () => jest.advanceTimersByTime(3000));
      expect(dispatchSpy).toHaveBeenCalledTimes(3);
      expect(dispatchSpy).toHaveBeenNthCalledWith(1, {
        type: 'user/updateIsLoggingIn',
        payload: true
      });
      expect(dispatchSpy).toHaveBeenNthCalledWith(2, {
        type: 'user/updateToken',
        payload: {
          token: `Bearer ${UserInfo.token}`
        }
      });
      expect(dispatchSpy).toHaveBeenNthCalledWith(3, {
        type: 'user/updateIsLoggingIn',
        payload: false
      });
      expect(getSessionUserInfoAsyncSpy).toHaveBeenCalledTimes(1);
      expect(navigateSpy).toHaveBeenCalled();
      expect(navigateSpy).toHaveBeenCalledWith('/index1');
    });

    it('render with cloud-beaver path', async () => {
      const requestLogin = dms.addSession();
      useSearchParamsSpy.mockReturnValue([
        new URLSearchParams({
          target: encodeURIComponent('/project/700300/cloud-beaver')
        })
      ]);

      const { baseElement } = customRender();
      await act(async () => jest.advanceTimersByTime(0));
      expect(requestGetOauth2Tip).toHaveBeenCalledTimes(1);
      await act(async () => jest.advanceTimersByTime(3300));

      // Switch to local login tab
      fireEvent.click(screen.getByText('本地登录'));
      await act(async () => jest.advanceTimersByTime(100));

      fireEvent.change(getBySelector('#username', baseElement), {
        target: {
          value: 'admin1'
        }
      });
      await act(async () => jest.advanceTimersByTime(300));
      fireEvent.change(getBySelector('#password', baseElement), {
        target: {
          value: 'admin1'
        }
      });
      await act(async () => jest.advanceTimersByTime(300));
      fireEvent.click(screen.getByText('登 录'));
      await act(async () => jest.advanceTimersByTime(300));
      expect(baseElement).toMatchSnapshot();
      expect(verifyUserLoginSpy).toHaveBeenCalledTimes(1);
      await act(async () => jest.advanceTimersByTime(3000));
      expect(requestLogin).toHaveBeenCalledTimes(1);
      expect(requestLogin).toHaveBeenCalledWith({
        session: {
          username: 'admin1',
          password: 'admin1'
        }
      });
      await act(async () => jest.advanceTimersByTime(3000));
      expect(dispatchSpy).toHaveBeenCalledTimes(3);
      expect(dispatchSpy).toHaveBeenNthCalledWith(1, {
        type: 'user/updateIsLoggingIn',
        payload: true
      });
      expect(dispatchSpy).toHaveBeenNthCalledWith(2, {
        type: 'user/updateToken',
        payload: {
          token: `Bearer ${UserInfo.token}`
        }
      });
      expect(dispatchSpy).toHaveBeenNthCalledWith(3, {
        type: 'user/updateIsLoggingIn',
        payload: false
      });
      expect(getSessionUserInfoAsyncSpy).toHaveBeenCalledTimes(1);
      expect(navigateSpy).toHaveBeenCalled();
      expect(navigateSpy).toHaveBeenCalledWith(
        `/project/700300/cloud-beaver?${OPEN_CLOUD_BEAVER_URL_PARAM_NAME}=true`
      );
    });

    it('render search value with search params', async () => {
      const requestLogin = dms.addSession();
      useSearchParamsSpy.mockReturnValue([
        new URLSearchParams({
          target: encodeURIComponent('/transit?from=cloudbeaver')
        })
      ]);

      const { baseElement } = customRender();
      await act(async () => jest.advanceTimersByTime(0));
      expect(requestGetOauth2Tip).toHaveBeenCalledTimes(1);
      await act(async () => jest.advanceTimersByTime(3300));

      // Switch to local login tab
      fireEvent.click(screen.getByText('本地登录'));
      await act(async () => jest.advanceTimersByTime(100));

      fireEvent.change(getBySelector('#username', baseElement), {
        target: {
          value: 'admin1'
        }
      });
      await act(async () => jest.advanceTimersByTime(300));
      fireEvent.change(getBySelector('#password', baseElement), {
        target: {
          value: 'admin1'
        }
      });
      await act(async () => jest.advanceTimersByTime(300));
      fireEvent.click(screen.getByText('登 录'));
      await act(async () => jest.advanceTimersByTime(300));
      expect(baseElement).toMatchSnapshot();
      expect(verifyUserLoginSpy).toHaveBeenCalledTimes(1);
      await act(async () => jest.advanceTimersByTime(3000));
      expect(requestLogin).toHaveBeenCalledTimes(1);
      expect(requestLogin).toHaveBeenCalledWith({
        session: {
          username: 'admin1',
          password: 'admin1'
        }
      });
      await act(async () => jest.advanceTimersByTime(3000));
      expect(dispatchSpy).toHaveBeenCalledTimes(3);
      expect(dispatchSpy).toHaveBeenNthCalledWith(1, {
        type: 'user/updateIsLoggingIn',
        payload: true
      });
      expect(dispatchSpy).toHaveBeenNthCalledWith(2, {
        type: 'user/updateToken',
        payload: {
          token: `Bearer ${UserInfo.token}`
        }
      });
      expect(dispatchSpy).toHaveBeenNthCalledWith(3, {
        type: 'user/updateIsLoggingIn',
        payload: false
      });
      expect(getSessionUserInfoAsyncSpy).toHaveBeenCalledTimes(1);
      expect(navigateSpy).toHaveBeenCalled();
      expect(navigateSpy).toHaveBeenCalledWith('/transit?from=cloudbeaver');
    });
  });

  it('opens workbench with full page when target is /odc_query and does not call navigate', async () => {
    const requestLogin = dms.addSession();
    const originLocation = window.location;
    Object.defineProperty(window, 'location', {
      configurable: true,
      writable: true,
      value: {
        href: 'http://localhost/login?target=%2Fodc_query',
        hash: ''
      }
    });
    useSearchParamsSpy.mockReturnValue([
      new URLSearchParams({
        target: encodeURIComponent('/odc_query')
      })
    ]);
    requestGetOauth2Tip.mockImplementation(() =>
      createSpySuccessResponse({
        data: {
          enable_oauth2: false,
          login_tip: 'Login no Oauth2'
        }
      })
    );
    requestGetLoginBasicConfig.mockImplementation(() =>
      createSpySuccessResponse({
        data: {
          login_button_text: '登录',
          disable_user_pwd_login: false
        }
      })
    );

    const { baseElement } = customRender();
    await act(async () => jest.advanceTimersByTime(0));
    await act(async () => jest.advanceTimersByTime(3300));

    fireEvent.change(getBySelector('#username', baseElement), {
      target: { value: 'admin' }
    });
    await act(async () => jest.advanceTimersByTime(300));
    fireEvent.change(getBySelector('#password', baseElement), {
      target: { value: 'admin' }
    });
    await act(async () => jest.advanceTimersByTime(300));
    fireEvent.click(screen.getByText('登 录'));
    await act(async () => jest.advanceTimersByTime(300));
    expect(verifyUserLoginSpy).toHaveBeenCalledTimes(1);
    await act(async () => jest.advanceTimersByTime(3000));
    expect(requestLogin).toHaveBeenCalledTimes(1);
    await act(async () => jest.advanceTimersByTime(3000));
    expect(window.location.href).toBe('/odc_query');
    expect(navigateSpy).not.toHaveBeenCalled();

    Object.defineProperty(window, 'location', {
      configurable: true,
      writable: true,
      value: originLocation
    });
  });

  it('keeps workbench hash and query when target is /odc_query/#/sqlworkspace?foo=bar and does not call navigate', async () => {
    const requestLogin = dms.addSession();
    const originLocation = window.location;
    const workbenchTarget = '/odc_query/#/sqlworkspace?foo=bar';
    Object.defineProperty(window, 'location', {
      configurable: true,
      writable: true,
      value: {
        href: `http://localhost/login?target=${encodeURIComponent(
          workbenchTarget
        )}`,
        hash: ''
      }
    });
    useSearchParamsSpy.mockReturnValue([
      new URLSearchParams({
        target: encodeURIComponent(workbenchTarget)
      })
    ]);
    requestGetOauth2Tip.mockImplementation(() =>
      createSpySuccessResponse({
        data: {
          enable_oauth2: false,
          login_tip: 'Login no Oauth2'
        }
      })
    );
    requestGetLoginBasicConfig.mockImplementation(() =>
      createSpySuccessResponse({
        data: {
          login_button_text: '登录',
          disable_user_pwd_login: false
        }
      })
    );

    const { baseElement } = customRender();
    await act(async () => jest.advanceTimersByTime(0));
    await act(async () => jest.advanceTimersByTime(3300));

    fireEvent.change(getBySelector('#username', baseElement), {
      target: { value: 'admin' }
    });
    await act(async () => jest.advanceTimersByTime(300));
    fireEvent.change(getBySelector('#password', baseElement), {
      target: { value: 'admin' }
    });
    await act(async () => jest.advanceTimersByTime(300));
    fireEvent.click(screen.getByText('登 录'));
    await act(async () => jest.advanceTimersByTime(300));
    expect(verifyUserLoginSpy).toHaveBeenCalledTimes(1);
    await act(async () => jest.advanceTimersByTime(3000));
    expect(requestLogin).toHaveBeenCalledTimes(1);
    await act(async () => jest.advanceTimersByTime(3000));
    expect(window.location.href).toBe(workbenchTarget);
    expect(window.location.href).toContain('#/sqlworkspace');
    expect(window.location.href).toContain('foo=bar');
    expect(navigateSpy).not.toHaveBeenCalled();

    Object.defineProperty(window, 'location', {
      configurable: true,
      writable: true,
      value: originLocation
    });
  });

  it('does not open external site with full page when target is //evil.com', async () => {
    const requestLogin = dms.addSession();
    const originLocation = window.location;
    const loginHref = 'http://localhost/login?target=%2F%2Fevil.com';
    Object.defineProperty(window, 'location', {
      configurable: true,
      writable: true,
      value: {
        href: loginHref,
        hash: ''
      }
    });
    useSearchParamsSpy.mockReturnValue([
      new URLSearchParams({
        target: encodeURIComponent('//evil.com')
      })
    ]);
    requestGetOauth2Tip.mockImplementation(() =>
      createSpySuccessResponse({
        data: {
          enable_oauth2: false,
          login_tip: 'Login no Oauth2'
        }
      })
    );
    requestGetLoginBasicConfig.mockImplementation(() =>
      createSpySuccessResponse({
        data: {
          login_button_text: '登录',
          disable_user_pwd_login: false
        }
      })
    );

    const { baseElement } = customRender();
    await act(async () => jest.advanceTimersByTime(0));
    await act(async () => jest.advanceTimersByTime(3300));

    fireEvent.change(getBySelector('#username', baseElement), {
      target: { value: 'admin' }
    });
    await act(async () => jest.advanceTimersByTime(300));
    fireEvent.change(getBySelector('#password', baseElement), {
      target: { value: 'admin' }
    });
    await act(async () => jest.advanceTimersByTime(300));
    fireEvent.click(screen.getByText('登 录'));
    await act(async () => jest.advanceTimersByTime(300));
    expect(verifyUserLoginSpy).toHaveBeenCalledTimes(1);
    await act(async () => jest.advanceTimersByTime(3000));
    expect(requestLogin).toHaveBeenCalledTimes(1);
    await act(async () => jest.advanceTimersByTime(3000));
    expect(window.location.href).toBe(loginHref);
    expect(window.location.href.startsWith('http://localhost/login')).toBe(
      true
    );
    expect(window.location.href).not.toBe('//evil.com');
    expect(window.location.href).not.toBe('http://evil.com');
    expect(navigateSpy).toHaveBeenCalledWith(ROUTE_PATHS.BASE.HOME);
    expect(navigateSpy).not.toHaveBeenCalledWith('//evil.com');

    Object.defineProperty(window, 'location', {
      configurable: true,
      writable: true,
      value: originLocation
    });
  });

  it('does not open external site with full page when target is https://evil.com/odc_query', async () => {
    const requestLogin = dms.addSession();
    const originLocation = window.location;
    const illegalTarget = 'https://evil.com/odc_query';
    const loginHref = `http://localhost/login?target=${encodeURIComponent(
      illegalTarget
    )}`;
    Object.defineProperty(window, 'location', {
      configurable: true,
      writable: true,
      value: {
        href: loginHref,
        hash: ''
      }
    });
    useSearchParamsSpy.mockReturnValue([
      new URLSearchParams({
        target: encodeURIComponent(illegalTarget)
      })
    ]);
    requestGetOauth2Tip.mockImplementation(() =>
      createSpySuccessResponse({
        data: {
          enable_oauth2: false,
          login_tip: 'Login no Oauth2'
        }
      })
    );
    requestGetLoginBasicConfig.mockImplementation(() =>
      createSpySuccessResponse({
        data: {
          login_button_text: '登录',
          disable_user_pwd_login: false
        }
      })
    );

    const { baseElement } = customRender();
    await act(async () => jest.advanceTimersByTime(0));
    await act(async () => jest.advanceTimersByTime(3300));

    fireEvent.change(getBySelector('#username', baseElement), {
      target: { value: 'admin' }
    });
    await act(async () => jest.advanceTimersByTime(300));
    fireEvent.change(getBySelector('#password', baseElement), {
      target: { value: 'admin' }
    });
    await act(async () => jest.advanceTimersByTime(300));
    fireEvent.click(screen.getByText('登 录'));
    await act(async () => jest.advanceTimersByTime(300));
    expect(verifyUserLoginSpy).toHaveBeenCalledTimes(1);
    await act(async () => jest.advanceTimersByTime(3000));
    expect(requestLogin).toHaveBeenCalledTimes(1);
    await act(async () => jest.advanceTimersByTime(3000));
    expect(window.location.href).toBe(loginHref);
    expect(window.location.href.startsWith('http://localhost/login')).toBe(
      true
    );
    expect(window.location.href).not.toBe(illegalTarget);
    expect(window.location.href).not.toBe('https://evil.com/odc_query');
    expect(navigateSpy).toHaveBeenCalledWith(ROUTE_PATHS.BASE.HOME);
    expect(navigateSpy).not.toHaveBeenCalledWith(illegalTarget);

    Object.defineProperty(window, 'location', {
      configurable: true,
      writable: true,
      value: originLocation
    });
  });

  const submitLoginWithTarget = async (target: string) => {
    const requestLogin = dms.addSession();
    const originLocation = window.location;
    const loginHref = `http://localhost/login?target=${encodeURIComponent(
      target
    )}`;
    Object.defineProperty(window, 'location', {
      configurable: true,
      writable: true,
      value: {
        href: loginHref,
        hash: ''
      }
    });
    useSearchParamsSpy.mockReturnValue([
      new URLSearchParams({
        target: encodeURIComponent(target)
      })
    ]);
    requestGetOauth2Tip.mockImplementation(() =>
      createSpySuccessResponse({
        data: {
          enable_oauth2: false,
          login_tip: 'Login no Oauth2'
        }
      })
    );
    requestGetLoginBasicConfig.mockImplementation(() =>
      createSpySuccessResponse({
        data: {
          login_button_text: '登录',
          disable_user_pwd_login: false
        }
      })
    );

    const { baseElement } = customRender();
    await act(async () => jest.advanceTimersByTime(0));
    await act(async () => jest.advanceTimersByTime(3300));

    fireEvent.change(getBySelector('#username', baseElement), {
      target: { value: 'admin' }
    });
    await act(async () => jest.advanceTimersByTime(300));
    fireEvent.change(getBySelector('#password', baseElement), {
      target: { value: 'admin' }
    });
    await act(async () => jest.advanceTimersByTime(300));
    fireEvent.click(screen.getByText('登 录'));
    await act(async () => jest.advanceTimersByTime(300));
    expect(verifyUserLoginSpy).toHaveBeenCalledTimes(1);
    await act(async () => jest.advanceTimersByTime(3000));
    expect(requestLogin).toHaveBeenCalledTimes(1);
    await act(async () => jest.advanceTimersByTime(3000));
    return { originLocation, loginHref };
  };

  const restoreWindowLocation = (originLocation: Location) => {
    Object.defineProperty(window, 'location', {
      configurable: true,
      writable: true,
      value: originLocation
    });
  };

  it('keeps navigate for ordinary DMS route /index1 and does not open /odc_query with full page', async () => {
    const ordinaryTarget = '/index1';
    const { originLocation, loginHref } = await submitLoginWithTarget(
      ordinaryTarget
    );
    expect(navigateSpy).toHaveBeenCalledWith(ordinaryTarget);
    expect(navigateSpy).not.toHaveBeenCalledWith('/odc_query');
    expect(window.location.href).toBe(loginHref);
    expect(window.location.href).not.toBe('/odc_query');
    restoreWindowLocation(originLocation);
  });

  it('keeps navigate for /sql_query and does not open /odc_query with full page', async () => {
    const sqlQueryTarget = '/sql_query';
    const { originLocation, loginHref } = await submitLoginWithTarget(
      sqlQueryTarget
    );
    expect(navigateSpy).toHaveBeenCalledWith(sqlQueryTarget);
    expect(navigateSpy).not.toHaveBeenCalledWith('/odc_query');
    expect(window.location.href).toBe(loginHref);
    expect(window.location.href).not.toBe('/odc_query');
    restoreWindowLocation(originLocation);
  });

  it('keeps CloudBeaver branch when path ends with cloud-beaver and does not open /odc_query with full page', async () => {
    const cloudBeaverTarget = '/project/700300/cloud-beaver';
    const { originLocation, loginHref } = await submitLoginWithTarget(
      cloudBeaverTarget
    );
    expect(navigateSpy).toHaveBeenCalledWith(
      `${cloudBeaverTarget}?${OPEN_CLOUD_BEAVER_URL_PARAM_NAME}=true`
    );
    expect(navigateSpy).not.toHaveBeenCalledWith('/odc_query');
    expect(window.location.href).toBe(loginHref);
    expect(window.location.href).not.toBe('/odc_query');
    restoreWindowLocation(originLocation);
  });

  it('should navigate to workbench when shouldNavigateToWorkbench is true', async () => {
    const requestLogin = dms.addSession();
    getSessionUserInfoAsyncSpy.mockImplementation(() => Promise.resolve(true));

    requestGetOauth2Tip.mockImplementation(() =>
      createSpySuccessResponse({
        data: {
          enable_oauth2: false,
          login_tip: 'Login no Oauth2'
        }
      })
    );

    requestGetLoginBasicConfig.mockImplementation(() =>
      createSpySuccessResponse({
        data: {
          login_button_text: '登录',
          disable_user_pwd_login: false
        }
      })
    );

    const { baseElement } = customRender();
    await act(async () => jest.advanceTimersByTime(0));
    await act(async () => jest.advanceTimersByTime(3300));

    fireEvent.change(getBySelector('#username', baseElement), {
      target: { value: 'admin' }
    });
    await act(async () => jest.advanceTimersByTime(300));
    fireEvent.change(getBySelector('#password', baseElement), {
      target: { value: 'admin' }
    });
    await act(async () => jest.advanceTimersByTime(300));
    fireEvent.click(screen.getByText('登 录'));
    await act(async () => jest.advanceTimersByTime(300));
    expect(verifyUserLoginSpy).toHaveBeenCalledTimes(1);
    await act(async () => jest.advanceTimersByTime(3000));
    expect(requestLogin).toHaveBeenCalledTimes(1);
    await act(async () => jest.advanceTimersByTime(3000));
    expect(getAvailabilityZoneTipsAsyncSpy).toHaveBeenCalledTimes(1);
    expect(navigateToWorkbenchAsyncSpy).toHaveBeenCalledTimes(1);
  });

  it('should enable login button when user is admin regardless of disable_user_pwd_login setting', async () => {
    requestGetOauth2Tip.mockImplementation(() =>
      createSpySuccessResponse({
        data: {
          enable_oauth2: true,
          login_tip: 'Login With Oauth2'
        }
      })
    );

    requestGetLoginBasicConfig.mockImplementation(() =>
      createSpySuccessResponse({
        data: {
          login_button_text: '登录',
          disable_user_pwd_login: true
        }
      })
    );

    baseSuperRender(<Login />);
    await act(async () => jest.advanceTimersByTime(3000));

    fireEvent.click(screen.getByText('本地登录'));
    await act(async () => jest.advanceTimersByTime(100));
    await act(async () => jest.advanceTimersByTime(3000));

    expect(screen.getByText('登 录').closest('button')).toBeDisabled();

    fireEvent.mouseEnter(screen.getByText('登 录'));

    await screen.findByText('当前已禁用账密登录');

    fireEvent.change(getBySelector('#username'), {
      target: { value: SystemRole.admin }
    });
    await act(async () => jest.advanceTimersByTime(0));

    expect(screen.getByText('登 录').closest('button')).not.toBeDisabled();
  });

  it('render login snap when current browser is not chrome', async () => {
    const eventEmitSpy = jest.spyOn(eventEmitter, 'emit');
    const userAgentGetter = jest.spyOn(window.navigator, 'userAgent', 'get');
    userAgentGetter.mockReturnValue(
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.1 Safari/605.1.15'
    );
    customRender();
    await act(async () => jest.advanceTimersByTime(0));
    expect(requestGetOauth2Tip).toHaveBeenCalledTimes(1);
    await act(async () => jest.advanceTimersByTime(3300));
    expect(eventEmitSpy).toHaveBeenCalledTimes(1);
  });

  it('render login snap when chrome version less than 80', async () => {
    const eventEmitSpy = jest.spyOn(eventEmitter, 'emit');
    const userAgentGetter = jest.spyOn(window.navigator, 'userAgent', 'get');
    userAgentGetter.mockReturnValue(
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/79.0.0.0 Safari/537.36'
    );
    customRender();
    await act(async () => jest.advanceTimersByTime(0));
    expect(requestGetOauth2Tip).toHaveBeenCalledTimes(1);
    await act(async () => jest.advanceTimersByTime(3300));
    expect(eventEmitSpy).toHaveBeenCalledTimes(1);
  });

  it('render login snap when chrome version more than 80', async () => {
    const eventEmitSpy = jest.spyOn(eventEmitter, 'emit');
    const userAgentGetter = jest.spyOn(window.navigator, 'userAgent', 'get');
    userAgentGetter.mockReturnValue(
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/81.0.0.0 Safari/537.36'
    );
    customRender();
    await act(async () => jest.advanceTimersByTime(0));
    expect(requestGetOauth2Tip).toHaveBeenCalledTimes(1);
    await act(async () => jest.advanceTimersByTime(3300));
    expect(eventEmitSpy).not.toHaveBeenCalled();
  });
});
