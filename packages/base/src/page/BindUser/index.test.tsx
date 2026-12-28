import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { useNavigate } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { baseSuperRender } from '../../testUtils/superRender';
import dms from '@actiontech/shared/lib/testUtil/mockApi/base/global';
import { getBySelector } from '@actiontech/shared/lib/testUtil/customQuery';
import { eventEmitter } from '@actiontech/dms-kit/es/utils/EventEmitter';
import EmitterKey from '@actiontech/dms-kit/es/data/EmitterKey';
import {
  OPEN_CLOUD_BEAVER_URL_PARAM_NAME,
  ROUTE_PATHS
} from '@actiontech/dms-kit';

import BindUser from '.';
import { mockUseSessionUser } from '../../testUtils/mockHooks/mockUseSessionUser';
import { mockUseNavigateToWorkbench } from '../../testUtils/mockHooks/mockUseNavigateToWorkbench';

jest.mock('react-router-dom', () => {
  return {
    ...jest.requireActual('react-router-dom'),
    useNavigate: jest.fn()
  };
});

jest.mock('react-redux', () => ({
  ...jest.requireActual('react-redux'),
  useDispatch: jest.fn()
}));

describe('page/BindUser-ee', () => {
  const navigateSpy = jest.fn();
  const dispatchSpy = jest.fn();
  const getSessionUserInfoAsyncSpy = jest.fn(() => Promise.resolve(false));
  const navigateToWorkbenchAsyncSpy = jest.fn(() => Promise.resolve(undefined));
  const getAvailabilityZoneTipsAsyncSpy = jest.fn(() => Promise.resolve([]));

  const originLocation = window.location;

  const customRender = (path = '/user/bind') => {
    return baseSuperRender(<BindUser />, undefined, {
      routerProps: { initialEntries: [path] }
    });
  };

  const fillBindFormAndSubmit = async (baseElement: HTMLElement) => {
    fireEvent.change(getBySelector('#username', baseElement), {
      target: {
        value: 'oauth2_admin'
      }
    });
    await act(async () => jest.advanceTimersByTime(300));
    fireEvent.change(getBySelector('#password', baseElement), {
      target: {
        value: 'oauth2_admin'
      }
    });
    await act(async () => jest.advanceTimersByTime(300));
    await act(async () => {
      fireEvent.click(getBySelector('.login-btn', baseElement));
      await act(async () => jest.advanceTimersByTime(300));
    });
  };

  const mockBindPageLocation = (search: string) => {
    Object.defineProperty(window, 'location', {
      configurable: true,
      writable: true,
      value: {
        href: `http://localhost/user/bind?${search}`,
        hash: ''
      }
    });
  };

  beforeEach(() => {
    (useNavigate as jest.Mock).mockImplementation(() => navigateSpy);
    (useDispatch as jest.Mock).mockImplementation(() => dispatchSpy);
    jest.useFakeTimers();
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
    Object.defineProperty(window, 'location', {
      configurable: true,
      writable: true,
      value: originLocation
    });
    jest.useRealTimers();
    jest.clearAllMocks();
    cleanup();
  });

  it('render bind user ui snap', async () => {
    const { baseElement } = await act(async () => customRender());
    expect(
      screen.queryByText('如果用户名不存在，会自动创建')
    ).toBeInTheDocument();
    expect(baseElement).toMatchSnapshot();
  });

  describe('render bind user form item', () => {
    it('render form item error when no val', async () => {
      const { baseElement } = customRender();
      await act(async () => jest.advanceTimersByTime(300));

      await act(async () => {
        fireEvent.click(getBySelector('.login-btn', baseElement));
        await act(async () => jest.advanceTimersByTime(1000));
      });
      expect(baseElement).toMatchSnapshot();
    });

    it('render no oauth2_token params submit', async () => {
      const eventEmitSpy = jest.spyOn(eventEmitter, 'emit');
      const { baseElement } = customRender();
      await act(async () => jest.advanceTimersByTime(300));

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

      await act(async () => {
        fireEvent.click(getBySelector('.login-btn', baseElement));
        await act(async () => jest.advanceTimersByTime(300));
      });
      expect(eventEmitSpy).toHaveBeenCalledTimes(2);
      expect(eventEmitSpy).toHaveBeenCalledWith(
        EmitterKey.OPEN_GLOBAL_NOTIFICATION,
        'error',
        {
          description: '没有找到oauth token，请重试',
          duration: 0,
          message: 'oauth登录错误'
        }
      );
      expect(navigateSpy).toHaveBeenCalledTimes(1);
      expect(navigateSpy).toHaveBeenNthCalledWith(
        1,
        ROUTE_PATHS.BASE.LOGIN.index.path
      );
    });

    it('render oauth2_token params submit without target param', async () => {
      const search = `oauth2_token=oauth2_token_val&refresh_token=id_token_val`;
      const requestFn = dms.bindUser();
      const { baseElement } = customRender(`/user/bind?${search}`);
      await act(async () => jest.advanceTimersByTime(300));

      fireEvent.change(getBySelector('#username', baseElement), {
        target: {
          value: 'oauth2_admin'
        }
      });
      await act(async () => jest.advanceTimersByTime(300));
      fireEvent.change(getBySelector('#password', baseElement), {
        target: {
          value: 'oauth2_admin'
        }
      });
      await act(async () => jest.advanceTimersByTime(300));

      await act(async () => {
        fireEvent.click(getBySelector('.login-btn', baseElement));
        await act(async () => jest.advanceTimersByTime(300));
      });
      expect(baseElement).toMatchSnapshot();
      await act(async () => jest.advanceTimersByTime(3000));
      expect(requestFn).toHaveBeenCalled();
      expect(requestFn).toHaveBeenCalledWith({
        oauth2_token: 'oauth2_token_val',
        refresh_token: 'id_token_val',
        user_name: 'oauth2_admin',
        pwd: 'oauth2_admin'
      });
      await act(async () => jest.advanceTimersByTime(300));
      expect(dispatchSpy).toHaveBeenCalledTimes(3);
      expect(dispatchSpy).toHaveBeenNthCalledWith(1, {
        type: 'user/updateToken',
        payload: {
          token: 'Bearer token'
        }
      });
      expect(dispatchSpy).toHaveBeenNthCalledWith(2, {
        type: 'user/updateIsLoggingIn',
        payload: true
      });
      expect(dispatchSpy).toHaveBeenNthCalledWith(3, {
        type: 'user/updateIsLoggingIn',
        payload: false
      });
      expect(getSessionUserInfoAsyncSpy).toHaveBeenCalledTimes(1);
      expect(navigateSpy).toHaveBeenCalled();
      expect(navigateSpy).toHaveBeenCalledWith('/');
    });

    it('render oauth2_token params submit with target param', async () => {
      const search = `oauth2_token=oauth2_token_val&refresh_token=id_token_val&target=${encodeURIComponent(
        '/project/test'
      )}`;
      const requestFn = dms.bindUser();
      const { baseElement } = customRender(`/user/bind?${search}`);
      await act(async () => jest.advanceTimersByTime(300));

      fireEvent.change(getBySelector('#username', baseElement), {
        target: {
          value: 'oauth2_admin'
        }
      });
      await act(async () => jest.advanceTimersByTime(300));
      fireEvent.change(getBySelector('#password', baseElement), {
        target: {
          value: 'oauth2_admin'
        }
      });
      await act(async () => jest.advanceTimersByTime(300));

      await act(async () => {
        fireEvent.click(getBySelector('.login-btn', baseElement));
        await act(async () => jest.advanceTimersByTime(300));
      });
      await act(async () => jest.advanceTimersByTime(3000));
      expect(requestFn).toHaveBeenCalled();
      await act(async () => jest.advanceTimersByTime(300));
      expect(dispatchSpy).toHaveBeenCalledTimes(3);
      expect(dispatchSpy).toHaveBeenNthCalledWith(1, {
        type: 'user/updateToken',
        payload: {
          token: 'Bearer token'
        }
      });
      expect(dispatchSpy).toHaveBeenNthCalledWith(2, {
        type: 'user/updateIsLoggingIn',
        payload: true
      });
      expect(dispatchSpy).toHaveBeenNthCalledWith(3, {
        type: 'user/updateIsLoggingIn',
        payload: false
      });
      expect(getSessionUserInfoAsyncSpy).toHaveBeenCalledTimes(1);
      expect(navigateSpy).toHaveBeenCalled();
      expect(navigateSpy).toHaveBeenCalledWith('/project/test');
    });

    it('render oauth2_token params submit with target param containing query params', async () => {
      const search = `oauth2_token=oauth2_token_val&refresh_token=id_token_val&target=${encodeURIComponent(
        '/project/test?active=overview'
      )}`;
      const requestFn = dms.bindUser();
      const { baseElement } = customRender(`/user/bind?${search}`);
      await act(async () => jest.advanceTimersByTime(300));

      fireEvent.change(getBySelector('#username', baseElement), {
        target: {
          value: 'oauth2_admin'
        }
      });
      await act(async () => jest.advanceTimersByTime(300));
      fireEvent.change(getBySelector('#password', baseElement), {
        target: {
          value: 'oauth2_admin'
        }
      });
      await act(async () => jest.advanceTimersByTime(300));

      await act(async () => {
        fireEvent.click(getBySelector('.login-btn', baseElement));
        await act(async () => jest.advanceTimersByTime(300));
      });
      await act(async () => jest.advanceTimersByTime(3000));
      expect(requestFn).toHaveBeenCalled();
      await act(async () => jest.advanceTimersByTime(300));
      expect(dispatchSpy).toHaveBeenCalledTimes(3);
      expect(dispatchSpy).toHaveBeenNthCalledWith(1, {
        type: 'user/updateToken',
        payload: {
          token: 'Bearer token'
        }
      });
      expect(dispatchSpy).toHaveBeenNthCalledWith(2, {
        type: 'user/updateIsLoggingIn',
        payload: true
      });
      expect(dispatchSpy).toHaveBeenNthCalledWith(3, {
        type: 'user/updateIsLoggingIn',
        payload: false
      });
      expect(getSessionUserInfoAsyncSpy).toHaveBeenCalledTimes(1);
      expect(navigateSpy).toHaveBeenCalled();
      expect(navigateSpy).toHaveBeenCalledWith('/project/test?active=overview');
    });

    it('render oauth2_token params submit with cloud-beaver target param', async () => {
      const search = `oauth2_token=oauth2_token_val&refresh_token=id_token_val&target=${encodeURIComponent(
        '/cloud-beaver'
      )}`;
      const requestFn = dms.bindUser();
      const { baseElement } = customRender(`/user/bind?${search}`);
      await act(async () => jest.advanceTimersByTime(300));

      fireEvent.change(getBySelector('#username', baseElement), {
        target: {
          value: 'oauth2_admin'
        }
      });
      await act(async () => jest.advanceTimersByTime(300));
      fireEvent.change(getBySelector('#password', baseElement), {
        target: {
          value: 'oauth2_admin'
        }
      });
      await act(async () => jest.advanceTimersByTime(300));

      await act(async () => {
        fireEvent.click(getBySelector('.login-btn', baseElement));
        await act(async () => jest.advanceTimersByTime(300));
      });
      await act(async () => jest.advanceTimersByTime(3000));
      expect(requestFn).toHaveBeenCalled();
      await act(async () => jest.advanceTimersByTime(300));
      expect(dispatchSpy).toHaveBeenCalledTimes(3);
      expect(dispatchSpy).toHaveBeenNthCalledWith(1, {
        type: 'user/updateToken',
        payload: {
          token: 'Bearer token'
        }
      });
      expect(dispatchSpy).toHaveBeenNthCalledWith(2, {
        type: 'user/updateIsLoggingIn',
        payload: true
      });
      expect(dispatchSpy).toHaveBeenNthCalledWith(3, {
        type: 'user/updateIsLoggingIn',
        payload: false
      });
      expect(getSessionUserInfoAsyncSpy).toHaveBeenCalledTimes(1);
      expect(navigateSpy).toHaveBeenCalled();
      expect(navigateSpy).toHaveBeenCalledWith(
        '/cloud-beaver?open_cloud_beaver=true'
      );
    });

    it('opens workbench with full page when target is /odc_query and does not call navigate', async () => {
      const workbenchTarget = '/odc_query';
      const search = `oauth2_token=oauth2_token_val&refresh_token=id_token_val&target=${encodeURIComponent(
        workbenchTarget
      )}`;
      mockBindPageLocation(search);
      const requestFn = dms.bindUser();
      const { baseElement } = customRender(`/user/bind?${search}`);
      await act(async () => jest.advanceTimersByTime(300));

      await fillBindFormAndSubmit(baseElement);
      await act(async () => jest.advanceTimersByTime(3000));
      expect(requestFn).toHaveBeenCalled();
      await act(async () => jest.advanceTimersByTime(300));
      expect(window.location.href).toBe(workbenchTarget);
      expect(navigateSpy).not.toHaveBeenCalled();
    });

    it('keeps workbench hash and query when target is /odc_query/#/sqlworkspace?foo=bar and does not call navigate', async () => {
      const workbenchTarget = '/odc_query/#/sqlworkspace?foo=bar';
      const search = `oauth2_token=oauth2_token_val&refresh_token=id_token_val&target=${encodeURIComponent(
        workbenchTarget
      )}`;
      mockBindPageLocation(search);
      const requestFn = dms.bindUser();
      const { baseElement } = customRender(`/user/bind?${search}`);
      await act(async () => jest.advanceTimersByTime(300));

      await fillBindFormAndSubmit(baseElement);
      await act(async () => jest.advanceTimersByTime(3000));
      expect(requestFn).toHaveBeenCalled();
      await act(async () => jest.advanceTimersByTime(300));
      expect(window.location.href).toBe(workbenchTarget);
      expect(window.location.href).toContain('#/sqlworkspace');
      expect(window.location.href).toContain('foo=bar');
      expect(navigateSpy).not.toHaveBeenCalled();
    });

    it('does not open external site with full page when target is //evil.com', async () => {
      const illegalTarget = '//evil.com';
      const search = `oauth2_token=oauth2_token_val&refresh_token=id_token_val&target=${encodeURIComponent(
        illegalTarget
      )}`;
      const bindHref = `http://localhost/user/bind?${search}`;
      mockBindPageLocation(search);
      const requestFn = dms.bindUser();
      const { baseElement } = customRender(`/user/bind?${search}`);
      await act(async () => jest.advanceTimersByTime(300));

      await fillBindFormAndSubmit(baseElement);
      await act(async () => jest.advanceTimersByTime(3000));
      expect(requestFn).toHaveBeenCalled();
      await act(async () => jest.advanceTimersByTime(300));
      expect(window.location.href).toBe(bindHref);
      expect(
        window.location.href.startsWith('http://localhost/user/bind')
      ).toBe(true);
      expect(window.location.href).not.toBe(illegalTarget);
      expect(navigateSpy).toHaveBeenCalledWith(ROUTE_PATHS.BASE.HOME);
      expect(navigateSpy).not.toHaveBeenCalledWith(illegalTarget);
    });

    it('does not open external site with full page when target is https://evil.com/odc_query', async () => {
      const illegalTarget = 'https://evil.com/odc_query';
      const search = `oauth2_token=oauth2_token_val&refresh_token=id_token_val&target=${encodeURIComponent(
        illegalTarget
      )}`;
      const bindHref = `http://localhost/user/bind?${search}`;
      mockBindPageLocation(search);
      const requestFn = dms.bindUser();
      const { baseElement } = customRender(`/user/bind?${search}`);
      await act(async () => jest.advanceTimersByTime(300));

      await fillBindFormAndSubmit(baseElement);
      await act(async () => jest.advanceTimersByTime(3000));
      expect(requestFn).toHaveBeenCalled();
      await act(async () => jest.advanceTimersByTime(300));
      expect(window.location.href).toBe(bindHref);
      expect(
        window.location.href.startsWith('http://localhost/user/bind')
      ).toBe(true);
      expect(window.location.href).not.toBe(illegalTarget);
      expect(navigateSpy).toHaveBeenCalledWith(ROUTE_PATHS.BASE.HOME);
      expect(navigateSpy).not.toHaveBeenCalledWith(illegalTarget);
    });
  });

  describe('render url have search val', () => {
    it('render search have error', async () => {
      const search = `error=error_info`;
      const eventEmitSpy = jest.spyOn(eventEmitter, 'emit');
      customRender(`/user/bind?${search}`);
      await act(async () => jest.advanceTimersByTime(300));
      expect(eventEmitSpy).toHaveBeenCalledTimes(2);
      expect(eventEmitSpy).toHaveBeenCalledWith(
        EmitterKey.OPEN_GLOBAL_NOTIFICATION,
        'error',
        {
          description: 'error_info',
          duration: 0,
          message: 'oauth登录错误'
        }
      );
      expect(navigateSpy).toHaveBeenCalledTimes(1);
      expect(navigateSpy).toHaveBeenNthCalledWith(
        1,
        ROUTE_PATHS.BASE.LOGIN.index.path
      );
    });

    it('render search have user_exist is not true', async () => {
      const search = `user_exist=false`;
      customRender(`/user/bind?${search}`);
      await act(async () => jest.advanceTimersByTime(300));
    });

    it('render search have user_exist is true && token not val', async () => {
      const search = `user_exist=true&dms_token`;
      const eventEmitSpy = jest.spyOn(eventEmitter, 'emit');
      customRender(`/user/bind?${search}`);
      await act(async () => jest.advanceTimersByTime(300));
      expect(eventEmitSpy).toHaveBeenCalledTimes(2);
      expect(eventEmitSpy).toHaveBeenCalledWith(
        EmitterKey.OPEN_GLOBAL_NOTIFICATION,
        'error',
        {
          description: '没有找到token，请重试',
          duration: 0,
          message: 'oauth登录错误'
        }
      );
      expect(navigateSpy).toHaveBeenCalledTimes(1);
      expect(navigateSpy).toHaveBeenNthCalledWith(
        1,
        ROUTE_PATHS.BASE.LOGIN.index.path
      );
    });

    it('render search have user_exist is true && token val', async () => {
      const search = `user_exist=true&dms_token=111111`;
      customRender(`/user/bind?${search}`);
      await act(async () => jest.advanceTimersByTime(300));
      expect(dispatchSpy).toHaveBeenCalledTimes(3);
      expect(dispatchSpy).toHaveBeenNthCalledWith(1, {
        type: 'user/updateToken',
        payload: {
          token: 'Bearer 111111'
        }
      });
      expect(dispatchSpy).toHaveBeenNthCalledWith(2, {
        type: 'user/updateIsLoggingIn',
        payload: true
      });
      expect(dispatchSpy).toHaveBeenNthCalledWith(3, {
        type: 'user/updateIsLoggingIn',
        payload: false
      });
      expect(getSessionUserInfoAsyncSpy).toHaveBeenCalledTimes(1);
      expect(navigateSpy).toHaveBeenCalled();
      expect(navigateSpy).toHaveBeenCalledWith('/');
    });
  });

  it('render oauth2_token params submit with target param', async () => {
    const search = `dms_token=oauth2_token_val&user_exist=true&refresh_token=id_token_val&target=${encodeURIComponent(
      '/project/test'
    )}`;
    customRender(`/user/bind?${search}`);
    await act(async () => jest.advanceTimersByTime(300));
    expect(dispatchSpy).toHaveBeenCalledTimes(3);
    expect(dispatchSpy).toHaveBeenNthCalledWith(1, {
      type: 'user/updateToken',
      payload: {
        token: 'Bearer oauth2_token_val'
      }
    });
    expect(dispatchSpy).toHaveBeenNthCalledWith(2, {
      type: 'user/updateIsLoggingIn',
      payload: true
    });
    expect(dispatchSpy).toHaveBeenNthCalledWith(3, {
      type: 'user/updateIsLoggingIn',
      payload: false
    });
    expect(getSessionUserInfoAsyncSpy).toHaveBeenCalledTimes(1);
    expect(navigateSpy).toHaveBeenCalled();
    expect(navigateSpy).toHaveBeenCalledWith('/project/test');
  });

  it('opens workbench with full page when user_exist is true and target is /odc_query', async () => {
    const workbenchTarget = '/odc_query';
    const search = `dms_token=oauth2_token_val&user_exist=true&refresh_token=id_token_val&target=${encodeURIComponent(
      workbenchTarget
    )}`;
    mockBindPageLocation(search);
    customRender(`/user/bind?${search}`);
    await act(async () => jest.advanceTimersByTime(300));
    expect(dispatchSpy).toHaveBeenCalledTimes(3);
    expect(getSessionUserInfoAsyncSpy).toHaveBeenCalledTimes(1);
    expect(window.location.href).toBe(workbenchTarget);
    expect(navigateSpy).not.toHaveBeenCalled();
  });

  it('keeps workbench hash and query when user_exist is true and target is /odc_query/#/sqlworkspace?foo=bar', async () => {
    const workbenchTarget = '/odc_query/#/sqlworkspace?foo=bar';
    const search = `dms_token=oauth2_token_val&user_exist=true&refresh_token=id_token_val&target=${encodeURIComponent(
      workbenchTarget
    )}`;
    mockBindPageLocation(search);
    customRender(`/user/bind?${search}`);
    await act(async () => jest.advanceTimersByTime(300));
    expect(window.location.href).toBe(workbenchTarget);
    expect(window.location.href).toContain('#/sqlworkspace');
    expect(window.location.href).toContain('foo=bar');
    expect(navigateSpy).not.toHaveBeenCalled();
  });

  it('does not open external site with full page when user_exist is true and target is //evil.com', async () => {
    const illegalTarget = '//evil.com';
    const search = `dms_token=oauth2_token_val&user_exist=true&refresh_token=id_token_val&target=${encodeURIComponent(
      illegalTarget
    )}`;
    const bindHref = `http://localhost/user/bind?${search}`;
    mockBindPageLocation(search);
    customRender(`/user/bind?${search}`);
    await act(async () => jest.advanceTimersByTime(300));
    expect(dispatchSpy).toHaveBeenCalledTimes(3);
    expect(getSessionUserInfoAsyncSpy).toHaveBeenCalledTimes(1);
    expect(window.location.href).toBe(bindHref);
    expect(window.location.href.startsWith('http://localhost/user/bind')).toBe(
      true
    );
    expect(window.location.href).not.toBe(illegalTarget);
    expect(navigateSpy).toHaveBeenCalledWith(ROUTE_PATHS.BASE.HOME);
    expect(navigateSpy).not.toHaveBeenCalledWith(illegalTarget);
  });

  it('does not open external site with full page when user_exist is true and target is https://evil.com/odc_query', async () => {
    const illegalTarget = 'https://evil.com/odc_query';
    const search = `dms_token=oauth2_token_val&user_exist=true&refresh_token=id_token_val&target=${encodeURIComponent(
      illegalTarget
    )}`;
    const bindHref = `http://localhost/user/bind?${search}`;
    mockBindPageLocation(search);
    customRender(`/user/bind?${search}`);
    await act(async () => jest.advanceTimersByTime(300));
    expect(dispatchSpy).toHaveBeenCalledTimes(3);
    expect(getSessionUserInfoAsyncSpy).toHaveBeenCalledTimes(1);
    expect(window.location.href).toBe(bindHref);
    expect(window.location.href.startsWith('http://localhost/user/bind')).toBe(
      true
    );
    expect(window.location.href).not.toBe(illegalTarget);
    expect(navigateSpy).toHaveBeenCalledWith(ROUTE_PATHS.BASE.HOME);
    expect(navigateSpy).not.toHaveBeenCalledWith(illegalTarget);
  });

  const submitBindWithTarget = async (target: string) => {
    const search = `oauth2_token=oauth2_token_val&refresh_token=id_token_val&target=${encodeURIComponent(
      target
    )}`;
    mockBindPageLocation(search);
    const requestFn = dms.bindUser();
    const { baseElement } = customRender(`/user/bind?${search}`);
    await act(async () => jest.advanceTimersByTime(300));
    await fillBindFormAndSubmit(baseElement);
    await act(async () => jest.advanceTimersByTime(3000));
    expect(requestFn).toHaveBeenCalled();
    await act(async () => jest.advanceTimersByTime(300));
    return { search, bindHref: `http://localhost/user/bind?${search}` };
  };

  const enterBindWithExistingUserAndTarget = async (target: string) => {
    const search = `dms_token=oauth2_token_val&user_exist=true&refresh_token=id_token_val&target=${encodeURIComponent(
      target
    )}`;
    mockBindPageLocation(search);
    customRender(`/user/bind?${search}`);
    await act(async () => jest.advanceTimersByTime(300));
    expect(getSessionUserInfoAsyncSpy).toHaveBeenCalledTimes(1);
    return { search, bindHref: `http://localhost/user/bind?${search}` };
  };

  it('keeps navigate for ordinary DMS route /project/test and does not open /odc_query with full page', async () => {
    const ordinaryTarget = '/project/test';
    const { bindHref } = await submitBindWithTarget(ordinaryTarget);
    expect(navigateSpy).toHaveBeenCalledWith(ordinaryTarget);
    expect(navigateSpy).not.toHaveBeenCalledWith('/odc_query');
    expect(window.location.href).toBe(bindHref);
    expect(window.location.href).not.toBe('/odc_query');
  });

  it('keeps navigate for /sql_query and does not open /odc_query with full page', async () => {
    const sqlQueryTarget = '/sql_query';
    const { bindHref } = await submitBindWithTarget(sqlQueryTarget);
    expect(navigateSpy).toHaveBeenCalledWith(sqlQueryTarget);
    expect(navigateSpy).not.toHaveBeenCalledWith('/odc_query');
    expect(window.location.href).toBe(bindHref);
    expect(window.location.href).not.toBe('/odc_query');
  });

  it('keeps CloudBeaver branch when path ends with cloud-beaver and does not open /odc_query with full page', async () => {
    const cloudBeaverTarget = '/cloud-beaver';
    const { bindHref } = await submitBindWithTarget(cloudBeaverTarget);
    expect(navigateSpy).toHaveBeenCalledWith(
      `${cloudBeaverTarget}?${OPEN_CLOUD_BEAVER_URL_PARAM_NAME}=true`
    );
    expect(navigateSpy).not.toHaveBeenCalledWith('/odc_query');
    expect(window.location.href).toBe(bindHref);
    expect(window.location.href).not.toBe('/odc_query');
  });

  it('keeps navigate for ordinary DMS route /project/test when user_exist is true and does not open /odc_query with full page', async () => {
    const ordinaryTarget = '/project/test';
    const { bindHref } = await enterBindWithExistingUserAndTarget(
      ordinaryTarget
    );
    expect(navigateSpy).toHaveBeenCalledWith(ordinaryTarget);
    expect(navigateSpy).not.toHaveBeenCalledWith('/odc_query');
    expect(window.location.href).toBe(bindHref);
    expect(window.location.href).not.toBe('/odc_query');
  });

  it('keeps navigate for /sql_query when user_exist is true and does not open /odc_query with full page', async () => {
    const sqlQueryTarget = '/sql_query';
    const { bindHref } = await enterBindWithExistingUserAndTarget(
      sqlQueryTarget
    );
    expect(navigateSpy).toHaveBeenCalledWith(sqlQueryTarget);
    expect(navigateSpy).not.toHaveBeenCalledWith('/odc_query');
    expect(window.location.href).toBe(bindHref);
    expect(window.location.href).not.toBe('/odc_query');
  });

  it('keeps CloudBeaver branch when user_exist is true and path ends with cloud-beaver and does not open /odc_query with full page', async () => {
    const cloudBeaverTarget = '/cloud-beaver';
    const { bindHref } = await enterBindWithExistingUserAndTarget(
      cloudBeaverTarget
    );
    expect(navigateSpy).toHaveBeenCalledWith(
      `${cloudBeaverTarget}?${OPEN_CLOUD_BEAVER_URL_PARAM_NAME}=true`
    );
    expect(navigateSpy).not.toHaveBeenCalledWith('/odc_query');
    expect(window.location.href).toBe(bindHref);
    expect(window.location.href).not.toBe('/odc_query');
  });

  it('render login snap when current browser is not chrome', async () => {
    const eventEmitSpy = jest.spyOn(eventEmitter, 'emit');
    const userAgentGetter = jest.spyOn(window.navigator, 'userAgent', 'get');
    userAgentGetter.mockReturnValue(
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.1 Safari/605.1.15'
    );
    customRender();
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
    await act(async () => jest.advanceTimersByTime(3300));
    expect(eventEmitSpy).not.toHaveBeenCalled();
  });
});
