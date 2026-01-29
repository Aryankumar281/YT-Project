"use client"

import * as React from "react"

interface DropdownMenuProps {
  children: React.ReactNode
}

interface DropdownMenuTriggerProps {
  children: React.ReactNode
  asChild?: boolean
}

interface DropdownMenuContentProps {
  children: React.ReactNode
  align?: "start" | "center" | "end"
  className?: string
}

interface DropdownMenuItemProps {
  children: React.ReactNode
  className?: string
  onClick?: () => void
}

interface DropdownMenuLabelProps {
  children: React.ReactNode
}

interface DropdownMenuSeparatorProps {}

interface DropdownContextType {
  isOpen: boolean;
  toggleOpen: () => void;
  close: () => void;
}

const DropdownContext = React.createContext<DropdownContextType | undefined>(undefined);

const DropdownMenu = ({ children }: DropdownMenuProps) => {
  const [isOpen, setIsOpen] = React.useState(false);
  const dropdownRef = React.useRef<HTMLDivElement>(null);

  // Close dropdown when clicking outside
  React.useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  const toggleOpen = () => setIsOpen(!isOpen);
  const close = () => setIsOpen(false);

  return (
    <DropdownContext.Provider value={{ isOpen, toggleOpen, close }}>
      <div ref={dropdownRef} className="relative">
        {children}
      </div>
    </DropdownContext.Provider>
  );
};

const useDropdown = () => {
  const context = React.useContext(DropdownContext);
  if (!context) {
    throw new Error('Dropdown components must be used within a DropdownMenu');
  }
  return context;
};

const DropdownMenuTrigger = ({ children }: DropdownMenuTriggerProps) => {
  const { toggleOpen } = useDropdown();
  
  return (
    <button type="button" onClick={toggleOpen}>
      {children}
    </button>
  );
};

const DropdownMenuContent = ({ children, align = "center", className = "" }: DropdownMenuContentProps) => {
  const { isOpen } = useDropdown();

  if (!isOpen) return null;

  const alignmentClasses = {
    start: "left-0",
    center: "left-1/2 transform -translate-x-1/2",
    end: "right-0"
  };
  
  return (
    <div 
      className={`absolute top-full mt-2 min-w-[200px] bg-white border border-gray-200 rounded-md shadow-lg z-50 ${alignmentClasses[align]} ${className}`}
    >
      {children}
    </div>
  );
};

const DropdownMenuItem = ({ children, className = "", onClick }: DropdownMenuItemProps) => {
  const { close } = useDropdown();

  const handleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (onClick) {
      onClick();
    }
    close(); // Close the dropdown after clicking an item
  };

  return (
    <div 
      className={`px-4 py-2 text-sm cursor-pointer hover:bg-gray-100 flex items-center ${className}`}
      onClick={handleClick}
    >
      {children}
    </div>
  );
};

const DropdownMenuLabel = ({ children }: DropdownMenuLabelProps) => {
  return <div className="px-4 py-2 text-xs font-semibold text-gray-500 uppercase tracking-wider">{children}</div>;
};

const DropdownMenuSeparator = () => {
  return <div className="h-px bg-gray-200 my-1"></div>;
}

export {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
}