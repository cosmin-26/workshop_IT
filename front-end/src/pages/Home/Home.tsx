import "./Home.css";
import { useAuth } from "../../context/AuthContext";

export default function HomePage() {
	const { user } = useAuth();

	return (
		<div className="home">
			<section className="banner">
				<h2>
					{user
						? "Ai intrat în cont! Hatz cu vlog"
						: "Creează-ți cont și hai la vlog!"}
				</h2>
			</section>
		</div>
	);
}
