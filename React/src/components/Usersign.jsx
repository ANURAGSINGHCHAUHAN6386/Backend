import React from 'react'
import { useState } from "react";
import axios from 'axios';
const url = "http://localhost:3000/";
const Signup = () => {
  const [formData, setFormData] = useState({
    id: "",
    name: "",
    email: ""

  });

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    try{
        const reponse = await axios.post( '$(url)create',forData);

        console.log("SinUp Successful!");

        setFormData({
            name: "",
            email: "",
            password: "",
        });
    } catch(error){
        console.error(error);
        alert("Signup Failed");
    }
  };

};