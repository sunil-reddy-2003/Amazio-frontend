import { createContext, useContext, useState, useEffect } from "react";
import { setAuthLogoutHandler } from "../api/api";

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [isLoggedIn, setIsLoggedIn] = useState(
    () => !!localStorage.getItem("token")
  );

  const [redirectAfterLogin, setRedirectAfterLogin] = useState(null);

  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("user")) || null;
    } catch {
      return null;
    }
  });

  const [isAdmin, setIsAdmin] = useState(() => {
    try {
      const savedUser = JSON.parse(localStorage.getItem("user"));
      return savedUser?.role === "ADMIN";
    } catch {
      return false;
    }
  });

  const logout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");

    setIsLoggedIn(false);
    setUser(null);
    setIsAdmin(false);
  };

  useEffect(() => {
    setAuthLogoutHandler(logout);

    return () => {
      setAuthLogoutHandler(null);
    };
  }, []);

  return (
    <AuthContext.Provider
      value={{
        isLoggedIn,
        setIsLoggedIn,
        redirectAfterLogin,
        setRedirectAfterLogin,
        user,
        setUser,
        isAdmin,
        setIsAdmin,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);