"use client";

import React from "react";
import Image from "next/image";
import Button from "../shared/button";

interface GoogleSignInProps {
  mode: "signin" | "signup";
  disabled?: boolean;
  containerStyle?: string;
  btnStyle?: string;
  isLoading?: boolean;
  onClick?: () => void;
}

const GoogleSignIn: React.FC<GoogleSignInProps> = ({
  mode,
  disabled = false,
  containerStyle = "w-full",
  btnStyle = "",
  isLoading = false,
  onClick,
}) => {
  const buttonText =
    mode === "signin" ? "Sign in with Google" : "Sign up with Google";

  const loadingText =
    mode === "signin" ? "Signing in..." : "Signing up...";

  return (
    <Button
      hasSideIcon
      isDisabled={disabled || isLoading}
      containerStyle={containerStyle}
      btnStyle={btnStyle}
      onPress={onClick}
      isLoading={isLoading}
      title={isLoading ? loadingText : buttonText}
      sideIcon={
        <Image
          src="/Google.svg"
          alt="Google"
          width={20}
          height={20}
          className={isLoading ? "opacity-50" : ""}
        />
      }
      bgColor="#6366F1"
      hoverColor="#4F46E5"
      borderColor="#6639CA"
    />
  );
};

export default GoogleSignIn;
