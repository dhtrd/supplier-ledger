import { Component, type ReactNode } from 'react';
import { reportError } from './errors';

/**
 * A screen that failed to load or render shows a visible error with a retry
 * instead of a blank page (no silent failures).
 */
export class PageErrorBoundary extends Component<
  { children: ReactNode; resetKey?: string },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }

  /** Moving to another screen clears the error. */
  componentDidUpdate(prev: { resetKey?: string }): void {
    if (this.state.failed && prev.resetKey !== this.props.resetKey)
      this.setState({ failed: false });
  }

  componentDidCatch(e: unknown): void {
    reportError('page', e);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="pad">
        <div className="banner banner-err" role="alert">
          <p style={{ margin: 0, lineHeight: 1.8 }}>
            تعذّر تحميل هذه الصفحة. تحقّق من الاتصال ثم أعد المحاولة.
          </p>
          <button type="button" className="btn btn-sm" onClick={() => window.location.reload()}>
            إعادة المحاولة
          </button>
        </div>
      </div>
    );
  }
}
