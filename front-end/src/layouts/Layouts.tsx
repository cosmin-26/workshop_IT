import { Outlet } from "react-router-dom";
import Navbar from "../components/Navbar/Navbar";
import Footer from "../components/Footer/Footer";
import "./layouts.css";

export default function Layout() {
	return (
		<div className="layout">
			<Navbar />
			<main className="container">
				<Outlet />
			</main>
			<Footer />
		</div>
	);
}
