import "./SignUp.css";
import { Navigate, useNavigate } from "react-router-dom";
import { useState, type FormEvent } from "react";
import { useAuth } from "../../context/AuthContext";
import InputObraznic from "../../utils/Input/input";
import nameImage from "../../assets/fullNameIcon.png";
import phoneImage from "../../assets/phone (1).png";
import emailImage from "../../assets/mail.png";
import passwordImage from "../../assets/lock.png";

export default function SignUpPage() {
	const { user, register } = useAuth();
	const navigate = useNavigate();

	const [name, setName] = useState("");
	const [phone, setPhone] = useState("");
	const [email, setEmail] = useState("");
	const [password, setPassword] = useState("");
	const [confirmPassword, setConfirmPassword] = useState("");
	const [error, setError] = useState<string | null>(null);
	const [submitting, setSubmitting] = useState(false);

	if (user) return <Navigate to="/profile" replace />;

	const handleSignUp = async (e: FormEvent<HTMLFormElement>) => {
		e.preventDefault();
		setError(null);

		if (!name.trim() || !email.trim()) {
			setError("Name and email are required");
			return;
		}
		if (password.length < 8) {
			setError("Password must be at least 8 characters");
			return;
		}
		if (password !== confirmPassword) {
			setError("Passwords do not match");
			return;
		}

		setSubmitting(true);
		try {
			await register({ name, phone, email, password });
			navigate("/profile", { replace: true });
		} catch (err) {
			console.error(err);
			setError(err instanceof Error ? err.message : "Registration failed");
		} finally {
			setSubmitting(false);
		}
	};

	return (
		<form className="signup-container" onSubmit={handleSignUp} noValidate>
			<div className="title-wrapper">
				<p>Pregatit sa devii influencer IT?</p>
			</div>

			<div className="inputs-wrapper">
				<InputObraznic text="Full name" image={nameImage} setThing={setName} />
				<InputObraznic
					text="Phone number"
					image={phoneImage}
					setThing={setPhone}
				/>
				<InputObraznic text="E-mail" image={emailImage} setThing={setEmail} />
				<InputObraznic
					text="Password"
					image={passwordImage}
					setThing={setPassword}
				/>
				<InputObraznic
					text="Confirm Password"
					image={passwordImage}
					setThing={setConfirmPassword}
				/>
			</div>

			{error && (
				<p role="alert" className="signup-error">
					{error}
				</p>
			)}

			<div className="button-wrapper">
				<button type="submit" disabled={submitting}>
					{submitting ? "Creating account..." : "Register"}
				</button>
			</div>
		</form>
	);
}
