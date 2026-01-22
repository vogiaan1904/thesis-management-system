import { useRef, forwardRef, useImperativeHandle } from 'react';
import SignatureCanvasLib from 'react-signature-canvas';
import { RotateCcw } from 'lucide-react';

export interface SignatureCanvasRef {
  isEmpty: () => boolean;
  clear: () => void;
  toDataURL: (type?: string) => string;
  toBlob: () => Promise<Blob>;
}

interface SignatureCanvasProps {
  width?: number;
  height?: number;
  className?: string;
}

const SignatureCanvas = forwardRef<SignatureCanvasRef, SignatureCanvasProps>(
  ({ width = 500, height = 200, className = '' }, ref) => {
    const canvasRef = useRef<SignatureCanvasLib>(null);

    useImperativeHandle(ref, () => ({
      isEmpty: () => {
        return canvasRef.current?.isEmpty() ?? true;
      },
      clear: () => {
        canvasRef.current?.clear();
      },
      toDataURL: (type = 'image/png') => {
        return canvasRef.current?.toDataURL(type) ?? '';
      },
      toBlob: async () => {
        const dataURL = canvasRef.current?.toDataURL('image/png') ?? '';
        const response = await fetch(dataURL);
        return response.blob();
      },
    }));

    const handleClear = () => {
      canvasRef.current?.clear();
    };

    return (
      <div className={`relative ${className}`}>
        <div className="border-2 border-gray-300 rounded-lg bg-white">
          <SignatureCanvasLib
            ref={canvasRef}
            canvasProps={{
              width,
              height,
              className: 'signature-canvas rounded-lg',
            }}
            backgroundColor="rgb(255, 255, 255)"
            penColor="rgb(0, 0, 0)"
          />
        </div>
        <button
          type="button"
          onClick={handleClear}
          className="absolute top-2 right-2 p-2 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors shadow-sm"
          title="Clear signature"
        >
          <RotateCcw className="w-4 h-4 text-gray-600" strokeWidth={1.5} />
        </button>
        <p className="text-xs text-gray-500 mt-2">
          Draw your signature using your mouse or touchpad
        </p>
      </div>
    );
  },
);

SignatureCanvas.displayName = 'SignatureCanvas';

export default SignatureCanvas;
