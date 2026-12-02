import { NavLink, Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import "./navbar.css";

const linkClass = ({ isActive }: { isActive: boolean }) =>
	isActive ? "nav-link active" : "nav-link";

export default function Navbar() {
	const { user, loading, logout } = useAuth();
	const navigate = useNavigate();

	const handleLogout = async () => {
		await logout();
		navigate("/login");
	};

	// duce la feed și pune cursorul în bara de căutare
	const handleSearch = () =>
		navigate("/vlogs", { state: { focusSearch: true } });

	return (
		<header className="navbar">
			<Link to="/" className="navbar-logo">
				MyVlogs
			</Link>

			<nav className="navbar-links">
				<NavLink to="/vlogs" className={linkClass}>
					Vlogs Page
				</NavLink>

				<button
					type="button"
					className="nav-link nav-button nav-search"
					onClick={handleSearch}>
					<svg
						viewBox="0 0 24 24"
						width="18"
						height="18"
						fill="none"
						stroke="currentColor"
						strokeWidth="2"
						strokeLinecap="round"
						aria-hidden="true">
						<circle cx="10.5" cy="10.5" r="6.5" />
						<path d="M15.5 15.5L21 21" />
					</svg>
					Search
				</button>

				{/* cât timp se verifică autentificarea, nu afișăm butoanele de auth */}
				{!loading &&
					(user ? (
						<>
							<NavLink to="/profile" className={linkClass}>
								Profile Page
							</NavLink>
							<button
								type="button"
								className="nav-link nav-button"
								onClick={handleLogout}>
								Logout
							</button>
						</>
					) : (
						<>
							<NavLink to="/login" className={linkClass}>
								Login
							</NavLink>
							<NavLink to="/register" className={linkClass}>
								Register
							</NavLink>
						</>
					))}
			</nav>
		</header>
	);
}
