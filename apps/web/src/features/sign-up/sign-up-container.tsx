import { useState } from 'react';

import { deviceZone } from './device-zone';
import { SignUpView } from './sign-up-view';

/**
 * The sign-up, c4 (G2 § 15), which leaves everything on screen to the view (ADR-0004). It reads the
 * zone of the device once, while it mounts, so that the note does not change under the person's
 * hands (D-TZ). Sending the form, and the states of c5 and c6, arrive with T11.3.
 */
export function SignUpContainer() {
  const [zone] = useState(deviceZone);

  return <SignUpView zone={zone} sending={false} />;
}
