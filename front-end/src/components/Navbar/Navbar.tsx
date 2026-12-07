import { useEffect, useState } from "react";
import { NavLink, Link, useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import "./navbar.css";
import logoIT from "../../assets/logo-IT.png";

const linkClass = ({ isActive }: { isActive: boolean }) =>
	isActive ? "nav-link active" : "nav-link";

export default function Navbar() {
	const { user, loading, logout } = useAuth();
	const navigate = useNavigate();
	const location = useLocation();
	const [open, setOpen] = useState(false);

	// închide meniul când se schimbă pagina
	useEffect(() => {
		setOpen(false);
	}, [location.key]);

	const handleLogout = async () => {
		setOpen(false);
		await logout();
		navigate("/login");
	};

	// duce la feed și pune cursorul în bara de căutare
	const handleSearch = () => {
		setOpen(false);
		navigate("/vlogs", { state: { focusSearch: true } });
	};

	return (
		<header className="navbar">
			<Link to="/" className="navbar-logo">
				Vlog
				<img src={logoIT} alt="" />
			</Link>

			<button
				type="button"
				className={open ? "burger open" : "burger"}
				onClick={() => setOpen((o) => !o)}
				aria-label={open ? "Închide meniul" : "Deschide meniul"}
				aria-expanded={open}
				aria-controls="navbar-menu">
				<span />
				<span />
				<span />
			</button>

			<nav
				id="navbar-menu"
				className={open ? "navbar-links open" : "navbar-links"}>
				<NavLink to="/" end className={linkClass}>
					Home
				</NavLink>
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
