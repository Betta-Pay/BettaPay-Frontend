import '@testing-library/jest-dom';

// Polyfill TextEncoder, TextDecoder, and setImmediate for jsdom environments (common issue with Stellar SDK etc.)
if (typeof global.TextEncoder === 'undefined' || typeof global.TextDecoder === 'undefined') {
  const { TextEncoder, TextDecoder } = require('util');
  global.TextEncoder = TextEncoder;
  global.TextDecoder = TextDecoder;
}
if (typeof global.setImmediate === 'undefined') {
  global.setImmediate = typeof setImmediate !== 'undefined' ? setImmediate : ((fn, ...args) => setTimeout(fn, 0, ...args));
}

// jsdom does not expose the Fetch API Request and Response constructors. Next route handlers
// use the same edge-runtime Request/Response implementation in production.
if (typeof global.Request === 'undefined') {
  global.Request = require('next/dist/compiled/@edge-runtime/primitives').Request;
}
if (typeof global.Response === 'undefined') {
  global.Response = require('next/dist/compiled/@edge-runtime/primitives').Response;
}

// jsdom exposes getRandomValues but not SubtleCrypto; use Node's WebCrypto
// implementation so HMAC signing/verification works in component tests.
if (typeof globalThis.crypto === 'undefined' || !globalThis.crypto.subtle) {
  const { webcrypto } = require('crypto');
  Object.defineProperty(globalThis, 'crypto', { value: webcrypto, configurable: true });
  if (typeof window !== 'undefined') {
    Object.defineProperty(window, 'crypto', { value: webcrypto, configurable: true });
  }
}

// Mock matchMedia
if (typeof window !== 'undefined') {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: jest.fn().mockImplementation((query) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: jest.fn(), // Deprecated
      removeListener: jest.fn(), // Deprecated
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
      dispatchEvent: jest.fn(),
    })),
  });
}

// jsdom does not implement canvas; QR rendering tests only need a drawing surface.
// Skip in non-DOM environments (e.g. @jest-environment node suites) where the
// HTMLCanvasElement global does not exist.
if (typeof HTMLCanvasElement !== 'undefined') {
  HTMLCanvasElement.prototype.getContext = jest.fn(() => ({
    clearRect: jest.fn(), fillRect: jest.fn(), drawImage: jest.fn(),
    getImageData: jest.fn(), putImageData: jest.fn(), createImageData: jest.fn(),
    setTransform: jest.fn(), resetTransform: jest.fn(), scale: jest.fn(),
    save: jest.fn(), restore: jest.fn(), beginPath: jest.fn(), closePath: jest.fn(),
    moveTo: jest.fn(), lineTo: jest.fn(), stroke: jest.fn(), fill: jest.fn(),
    translate: jest.fn(), rotate: jest.fn(), arc: jest.fn(), rect: jest.fn(),
    clip: jest.fn(), measureText: jest.fn(() => ({ width: 0 })), fillText: jest.fn(),
  }));

  // Canvas toDataURL is used by QRCode download/print flows; stub it.
  if (!HTMLCanvasElement.prototype.toDataURL) {
    HTMLCanvasElement.prototype.toDataURL = jest.fn(() => 'data:image/png;base64,mock');
  } else {
    const origToDataURL = HTMLCanvasElement.prototype.toDataURL;
    HTMLCanvasElement.prototype.toDataURL = jest.fn(function(type) {
      try { return origToDataURL.call(this, type); } catch { return 'data:image/png;base64,mock'; }
    });
  }
}

// jsdom does not implement EventSource (used by NotificationCenter)
if (typeof global.EventSource === 'undefined') {
  class MockEventSource {
    url;
    onmessage = null;
    onerror = null;
    onopen = null;
    readyState = 0;
    close = jest.fn();
    addEventListener = jest.fn();
    removeEventListener = jest.fn();
    dispatchEvent = jest.fn(() => true);
    constructor(url) {
      this.url = url;
    }
  }
  global.EventSource = MockEventSource;
  if (typeof window !== 'undefined') {
    window.EventSource = MockEventSource;
  }
}

// jsdom does not implement document.execCommand (used by some clipboard fallbacks)
if (typeof document !== 'undefined') {
  // Always stub execCommand to return false by default so clipboard fallbacks
  // don't incorrectly succeed when mocked clipboard fails (CopyAddress test).
  // Tests that need it to succeed can override with mockReturnValueOnce(true).
  document.execCommand = jest.fn(() => false);
}

// Ensure fetch exists in tests that don't provide their own mock
if (typeof global.fetch === 'undefined') {
  global.fetch = jest.fn(() => Promise.resolve({ ok: true, json: async () => ({}) }));
}

// Stub window.matchMedia already handled above, ensure fetch on window as well
if (typeof window !== 'undefined' && typeof window.fetch === 'undefined') {
  window.fetch = global.fetch;
}

// Mock custom UI components that use complex Base UI primitives to avoid JSDOM compatibility issues
jest.mock('@/components/ui/input', () => {
  const React = require('react');
  const Input = React.forwardRef(({ className, type, invalid, 'aria-invalid': ariaInvalid, ...props }, ref) => {
    return (
      <input
        ref={ref}
        type={type}
        className={className}
        aria-invalid={invalid ? true : ariaInvalid}
        {...props}
      />
    );
  });
  Input.displayName = 'Input';
  return { Input };
});

jest.mock('@/components/ui/button', () => {
  const React = require('react');
  const Button = React.forwardRef(({ className, children, ...props }, ref) => {
    return (
      <button
        ref={ref}
        className={className}
        {...props}
      >
        {children}
      </button>
    );
  });
  Button.displayName = 'Button';
  const { buttonVariants } = jest.requireActual('@/components/ui/button');
  return { Button, buttonVariants };
});
