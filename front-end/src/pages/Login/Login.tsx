import "./Login.css";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { useState, type FormEvent } from "react";
import { useAuth } from "../../context/AuthContext";
import InputObraznic from "../../utils/Input/input";
import emailImage from "../../assets/mail.png";
import passwordImage from "../../assets/lock.png";

export default function LoginPage() {
	const { user, login } = useAuth();
	const navigate = useNavigate();
	const location = useLocation();

	const [email, setEmail] = useState("");
	const [password, setPassword] = useState("");
	const [error, setError] = useState<string | null>(null);
	const [submitting, setSubmitting] = useState(false);

	// unde baga sclavu dupa login
	const from = (location.state as { from?: string } | null)?.from ?? "/profile";

	if (user) return <Navigate to={from} replace />;

	const handleLogin = async (e: FormEvent<HTMLFormElement>) => {
		e.preventDefault();
		setError(null);

		if (!email.trim() || !password) {
			setError("Email and password are required");
			return;
		}

		setSubmitting(true);
		try {
			await login({ email, password });
			navigate(from, { replace: true });
		} catch (err) {
			setError(err instanceof Error ? err.message : "Login failed");
		} finally {
			setSubmitting(false);
		}
	};

	return (
		<form className="login-container" onSubmit={handleLogin} noValidate>
			<div className="title-wrapper">
				<p>Bine ai revenit!</p>
			</div>

			<div className="inputs-wrapper">
				<InputObraznic text="E-mail" image={emailImage} setThing={setEmail} />
				<InputObraznic
					text="Password"
					image={passwordImage}
					setThing={setPassword}
				/>
			</div>

			{error && (
				<p role="alert" className="signup-error">
					{error}
				</p>
			)}

			<div className="button-wrapper">
				<button type="submit" disabled={submitting}>
					{submitting ? "Logging in..." : "Login"}
				</button>
			</div>

			<p className="switch-mode">
				Nu ai cont?{" "}
				<Link to="/register" state={location.state}>
					Register
				</Link>
				.
			</p>
		</form>
	);
}
