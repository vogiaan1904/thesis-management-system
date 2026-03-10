import { useEffect, useRef } from 'react';
import { io, Socket } from 'socket.io-client';

export interface BatchCompleteEvent {
  batchId: string;
  status: 'COMPLETED' | 'FAILED';
  courseType: 'PRE_THESIS' | 'THESIS';
  totalStudents: number;
}

const SOCKET_URL = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000/api')
  .replace(/\/api$/, '');

export function useEnrollmentSocket(onComplete: (data: BatchCompleteEvent) => void) {
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => {
    const socket: Socket = io(`${SOCKET_URL}/course-enrollments`, {
      transports: ['websocket'],
    });

    socket.on('batch-processing-complete', (data: BatchCompleteEvent) => {
      onCompleteRef.current(data);
    });

    return () => {
      socket.disconnect();
    };
  }, []);
}
