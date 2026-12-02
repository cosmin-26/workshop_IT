import "./footer.css";

import instagram from "../../assets/lock.png";
import facebook from "../../assets/lock.png";
import youtube from "../../assets/lock.png";
import twitch from "../../assets/lock.png";

const socials = [
	{ name: "Instagram", icon: instagram, href: "https://instagram.com" },
	{ name: "Facebook", icon: facebook, href: "https://facebook.com" },
	{ name: "YouTube", icon: youtube, href: "https://youtube.com" },
	{ name: "Twitch", icon: twitch, href: "https://twitch.tv" },
];

export default function Footer() {
	return (
		<footer className="footer">
			<div className="footer-socials">
				{socials.map((s) => (
					<a
						key={s.name}
						href={s.href}
						target="_blank"
						rel="noreferrer"
						aria-label={s.name}>
						<img src={s.icon} alt="" />
					</a>
				))}
			</div>
			<p className="footer-copy">© {new Date().getFullYear()} Vlog IT</p>
		</footer>
	);
}
