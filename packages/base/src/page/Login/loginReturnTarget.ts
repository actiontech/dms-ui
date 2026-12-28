import {
  OPEN_CLOUD_BEAVER_URL_PARAM_NAME,
  ROUTE_PATHS
} from '@actiontech/dms-kit';

const ODC_WORKBENCH_PATH = '/odc_query';
const PROTOCOL_HEADER_PATTERN = /^[a-zA-Z][a-zA-Z0-9+.-]*:/;

export type LoginNavigate = (to: string) => void;

export function decodeLoginTarget(encodedTarget: string): string | null {
  try {
    return decodeURIComponent(encodedTarget);
  } catch {
    return null;
  }
}

function getPathWithoutQueryAndHash(decoded: string): string {
  return decoded.split('#')[0].split('?')[0];
}

export function isIllegalExternalTarget(decoded: string): boolean {
  if (!decoded) {
    return true;
  }
  if (decoded.startsWith('//')) {
    return true;
  }
  return PROTOCOL_HEADER_PATTERN.test(decoded);
}

export function isSameOriginWorkbenchTarget(decoded: string): boolean {
  if (!decoded) {
    return false;
  }
  if (isIllegalExternalTarget(decoded)) {
    return false;
  }
  const pathOnly = getPathWithoutQueryAndHash(decoded);
  return (
    pathOnly === ODC_WORKBENCH_PATH ||
    pathOnly.startsWith(`${ODC_WORKBENCH_PATH}/`)
  );
}

export function buildWorkbenchFullPageUrl(
  decoded: string,
  currentHash: string
): string {
  if (decoded.includes('#')) {
    return decoded;
  }
  return `${decoded}${currentHash || ''}`;
}

export function openWorkbenchTargetInFullPage(decoded: string): void {
  window.location.href = buildWorkbenchFullPageUrl(
    decoded,
    window.location.hash || ''
  );
}

export function navigateAfterLoginSuccess(
  encodedTarget: string | undefined | null,
  navigate: LoginNavigate
): void {
  if (!encodedTarget) {
    navigate(ROUTE_PATHS.BASE.HOME);
    return;
  }

  const decoded = decodeLoginTarget(encodedTarget);
  if (decoded === null || decoded === '') {
    navigate(ROUTE_PATHS.BASE.HOME);
    return;
  }

  if (isSameOriginWorkbenchTarget(decoded)) {
    openWorkbenchTargetInFullPage(decoded);
    return;
  }

  if (isIllegalExternalTarget(decoded)) {
    navigate(ROUTE_PATHS.BASE.HOME);
    return;
  }

  const [path, targetParams] = decoded.split('?');
  if (targetParams) {
    navigate(`${path}?${targetParams}`);
  } else if (path.endsWith('cloud-beaver')) {
    navigate(`${path}?${OPEN_CLOUD_BEAVER_URL_PARAM_NAME}=true`);
  } else {
    navigate(path);
  }
}
