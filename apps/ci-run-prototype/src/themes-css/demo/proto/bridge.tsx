// LOOK270: mount once inside <SimProvider>: the Review bar's clock (play, pause, jump, restart) drives the sample data.
import { useEffect } from 'react';
import { useSim } from '../../../sim';
import { protoClock } from './clock';

export function ProtoClockBridge() {
  const { t, paused } = useSim();
  useEffect(() => protoClock.drive(t, paused), [t, paused]);
  return null;
}
