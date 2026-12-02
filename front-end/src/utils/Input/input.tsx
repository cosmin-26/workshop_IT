import "./input.css";

export default function InputObraznic(props: {
	text: any;
	image: any;
	setThing: any;
}) {
	const { text, image, setThing } = props;

	const handleChange = (e: { target: { value: any } }) => {
		setThing(e.target.value);
	};
	return (
		<div className="input-wrapper">
			<img src={image} />
			<input type="text" placeholder={text} onChange={handleChange}></input>
		</div>
	);
}
