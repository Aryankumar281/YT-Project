"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { setAuthToken } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { toast } from "@/hooks/use-toast";

declare global {
  interface Window {
    google: any;
  }
}

// Simple SVG for Google logo
const GoogleIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" className="h-5 w-5">
    <path
      d="M12.48 10.92v3.28h7.84c-.24 1.84-.853 3.187-1.787 4.133-1.147 1.147-2.933 2.4-6.053 2.4-4.827 0-8.6-3.893-8.6-8.72s3.773-8.72 8.6-8.72c2.6 0 4.507 1.027 5.907 2.347l2.307-2.307C18.747 1.44 16.133 0 12.48 0 5.867 0 .307 5.387.307 12s5.56 12 12.173 12c3.573 0 6.267-1.173 8.373-3.36 2.16-2.16 2.84-5.213 2.84-7.667 0-.76-.053-1.467-.173-2.053H12.48z"
      fill="#4285F4"
    />
    <path
      d="M.307 12C.307 5.387 5.867 0 12.48 0c3.653 0 6.267 1.44 8.373 3.36l-2.307 2.307c-1.147-1.147-2.933-2.4-5.907-2.4-4.827 0-8.6 3.893-8.6 8.72l2.307-2.307z"
      fill="#34A853"
    />
    <path
      d="M12.48 24c3.573 0 6.267-1.173 8.373-3.36l-2.307-2.307c-1.147 1.147-2.933 2.4-5.907 2.4-4.827 0-8.6-3.893-8.6-8.72l-2.307 2.307C.307 18.613 5.867 24 12.48 24z"
      fill="#FBBC05"
    />
    <path
      d="M20.853 13.4c.067-.207.107-.427.107-.653 0-.227-.04-.447-.107-.653l2.307-2.307c.747 1.493 1.147 3.2 1.147 4.96 0 .76-.053 1.467-.173 2.053l-2.307-2.307z"
      fill="#EA4335"
    />
  </svg>
);

export default function GoogleLoginButton() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  const handleGoogleLogin = async () => {
    setLoading(true);
    
    try {
      // Load Google SDK if not already loaded
      if (!window.google) {
        // Dynamically load Google SDK
        const script = document.createElement('script');
        script.src = 'https://accounts.google.com/gsi/client';
        document.head.appendChild(script);

        script.onload = () => {
          initializeGoogleLogin();
        };
      } else {
        initializeGoogleLogin();
      }
    } catch (error) {
      console.error("Google login error:", error);
      setLoading(false);
      toast({
        title: "Error",
        description: "An error occurred during Google login",
        variant: "destructive",
      });
    }
  };

  const initializeGoogleLogin = () => {
    if (typeof window !== 'undefined' && window.google) {
      window.google.accounts.id.initialize({
        client_id: process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID,
        callback: handleCredentialResponse,
      });

      window.google.accounts.id.renderButton(
        document.getElementById('google-login-container'),
        { theme: 'outline', size: 'large' }
      );
    }
  };

  const handleCredentialResponse = async (response: any) => {
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_BACKEND_URL}/api/auth/google-login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ credential: response.credential }),
      });

      const data = await res.json();

      if (res.ok) {
        // Store the token
        setAuthToken(data.token);
        
        toast({
          title: "Success",
          description: "Signed in with Google successfully!",
        });
        
        // Redirect to dashboard
        router.push("/");
      } else {
        toast({
          title: "Error",
          description: data.error || "Google login failed",
          variant: "destructive",
        });
      }
    } catch (error) {
      console.error("Google login error:", error);
      toast({
        title: "Error",
        description: "An error occurred during Google login",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full">
      <Button
        type="button"
        variant="outline"
        className="w-full flex items-center justify-center gap-2"
        onClick={handleGoogleLogin}
        disabled={loading}
      >
        {loading ? (
          <div className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"></div>
        ) : (
          <GoogleIcon />
        )}
        <span>{loading ? "Signing in..." : "Continue with Google"}</span>
      </Button>
      <div id="google-login-container" className="hidden"></div>
    </div>
  );
}