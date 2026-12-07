import "./footer.css";

import instagram from "../../assets/link_icons/insta.png";
import facebook from "../../assets/link_icons/facceboc.png";
import youtube from "../../assets/link_icons/iutub.png";
import twitch from "../../assets/link_icons/twitch.png";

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
