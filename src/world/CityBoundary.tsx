"use client";

import { Component, type ReactNode } from "react";

type Props = { children: ReactNode; onError: () => void };

/**
 * Keeps a 3D failure (no usable WebGL, a scene bug, a chunk that won't load)
 * from taking the page down with it: renders nothing and tells Stage. A plain
 * boundary, not Next's catchError, because that one retries on navigation.
 */
export class CityBoundary extends Component<Props, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch() {
    this.props.onError();
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}
