import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import AppBackground from "./components/AppBackground/AppBackground";
import Layout from "./layouts/Layouts";
import SignUpPage from "./pages/sign_up/SignUp";
import LoginPage from "./pages/Login/Login";
import HomePage from "./pages/Home/Home";
import ProfilePage from "./pages/Profile/Profile";
import VlogPage from "./pages/Vlogs/VlogPage";
import FeedPage from "./pages/Feed/Feed";

export default function App() {
	return (
		<BrowserRouter>
			<AuthProvider>
				<AppBackground>
					<Routes>
						<Route element={<Layout />}>
							<Route path="/vlog/:id" element={<VlogPage />} />
							<Route path="/" element={<HomePage />} />
							<Route path="/vlogs" element={<FeedPage />} />
							<Route path="/login" element={<LoginPage />} />
							<Route path="/register" element={<SignUpPage />} />
							<Route path="/profile" element={<ProfilePage />} />
						</Route>
					</Routes>
				</AppBackground>
			</AuthProvider>
		</BrowserRouter>
	);
}
