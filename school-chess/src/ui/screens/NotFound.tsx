// A page that does not exist.
// SPDX-License-Identifier: GPL-3.0-or-later
import { href } from '../router';

export function NotFound() {
  return (
    <div className="stack">
      <h1>There is no page here</h1>
      <p>
        The link may be old. <a href={href('/')}>Go home</a>.
      </p>
    </div>
  );
}
