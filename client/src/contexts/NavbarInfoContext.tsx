import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';

interface NavbarInfo {
  title: string;
  content: ReactNode;
}

interface NavbarInfoContextValue {
  info: NavbarInfo | null;
  setInfo: (info: NavbarInfo | null) => void;
}

const NavbarInfoContext = createContext<NavbarInfoContextValue>({
  info: null,
  setInfo: () => {},
});

export function NavbarInfoProvider({ children }: { children: ReactNode }) {
  const [info, setInfo] = useState<NavbarInfo | null>(null);
  return (
    <NavbarInfoContext.Provider value={{ info, setInfo }}>
      {children}
    </NavbarInfoContext.Provider>
  );
}

export function useNavbarInfo() {
  return useContext(NavbarInfoContext);
}

/**
 * Call from a page component to register info panel content in the navbar.
 * Content is treated as static — pass stable JSX (define it outside the render
 * or wrap in useMemo) if it shouldn't change after mount.
 */
export function useSetNavbarInfo(title: string, content: ReactNode) {
  const { setInfo } = useNavbarInfo();
  const titleRef = useRef(title);
  const contentRef = useRef(content);

  useEffect(() => {
    setInfo({ title: titleRef.current, content: contentRef.current });
    return () => setInfo(null);
  }, [setInfo]);
}
