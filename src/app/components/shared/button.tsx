"use client";

import { cn } from "@/lib/utils";
import type React from "react";
import { memo, type ReactNode, forwardRef } from "react";

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  title?: string;
  children?: ReactNode;
  isLoading?: boolean;
  isDisabled?: boolean;
  textStyle?: string;
  sideIcon?: ReactNode;
  hasSideIcon?: boolean;
  btnStyle?: string;
  containerStyle?: string;
  onPress?: () => void;
  bgColor?: string;
  hoverColor?: string;
  borderColor?: string;
}

const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      type = "button",
      children,
      title,
      textStyle,
      isLoading = false,
      isDisabled = false,
      sideIcon,
      hasSideIcon = false,
      btnStyle,
      containerStyle,
      onPress,
      bgColor = "#6639CA",
      hoverColor = "#4F46E5",
      borderColor = "#6639CA",
      ...props
    },
    ref
  ) => {
    return (
      <button
        ref={ref}
        type={type}
        onClick={onPress}
        disabled={isDisabled}
        className={cn(
          "h-12 w-full flex items-center rounded-xl overflow-hidden transition-colors duration-300 !bg-[#6639CA]",
          borderColor && "border",
          containerStyle,
          btnStyle
          
        )}
        style={{
          backgroundColor: bgColor,
          borderColor,
        }}
        onMouseEnter={(e) => {
          if (!isDisabled) e.currentTarget.style.backgroundColor = hoverColor;
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.backgroundColor = bgColor;
        }}
        {...props}
      >
        {/* LEFT ICON STRIP */}
        {hasSideIcon && (
          <span className="flex items-center justify-center w-12 h-full bg-white border-r rounded-l-xl shrink-0">
            {sideIcon}
          </span>
        )}

        {/* CENTER TEXT */}
        <span
          className={cn(
            "flex-1 text-center font-medium text-base text-white",
            textStyle
          )}
        >
          {isLoading ? (
            <span className="inline-block w-5 h-5 border-2 border-white/40 border-t-white rounded-full animate-spin" />
          ) : title ? (
            title
          ) : (
            children
          )}
        </span>
      </button>
    );
  }
);

Button.displayName = "Button";

export default memo(Button);
