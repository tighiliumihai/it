import "./SignUp.css"
import InputObraznic from "./input/input.jsx"
import nameImage from "../../assets/fullNameIcon.png"
import phoneImage from "../../assets/phone (1).png"
import { useState } from "react"

export default function SignUpPage(){
    const [remembername, setRememberName] = useState()
    const [rememberPhon, setRememberPhon] = useState()

    const server = 'http://localhost:6969'
    async function handlesignUp(nume, parola) {
        const requestBody ={
                name: nume,
                parola: parola
        }
        const croiImiDaTigari = await fetch(server + '/user-post', {
            method: 'POST',
            headers:{'content-type': 'application/json'},
            body: JSON.stringify(requestBody)
        })

        console.log(croiImiDaTigari);
    }
    return(
    <div className="signup-container">
        <div className="title-wrapper">
            <p>Pregatit sa devii influencer IT?</p>
        </div>
        <div className="inputs-wrapper">
            <InputObraznic text={'full name'} image={nameImage} setThing={setRememberName}/>
            <InputObraznic text={'phon numba'} image={phoneImage} setThing={setRememberPhon}/>
        </div>
        <div className="button-wrapper">
            <button
            onClick={()=>{
                handlesignUp(remembername, rememberPhon)
                console.log(remembername, ">>>>", rememberPhon)
            }}
            >
                Sign Up
            </button>
        </div>
    </div>
    )
}