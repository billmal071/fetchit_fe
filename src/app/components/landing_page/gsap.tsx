// 'use client';

// import React, { useEffect, useRef } from 'react';
// import { gsap } from 'gsap';
// import { ScrollTrigger } from "gsap/ScrollTrigger"


// gsap.registerPlugin(ScrollTrigger) 

// const GsapTutorial = () => {
//   const boxRef = useRef(null)

//   useEffect(() => {
//     const tl = gsap.timeline();
//     tl.to('#blue', { 
//         duration: 2, 
//         x: 786,
//         scrollTrigger: {
//           trigger: '#green',
         
//           start: "top 80%",
//            endTrigger: '#red',
//           end: "top 30%",
//           scrub: true,
//           markers: true,
         
//           toggleActions: "restart pause reverse pause",
//         }
//       })
      
//   }, []);

//   return (
//     <div className=''>
//       <div id='green' className='bg-green-500 h-20 w-20'></div>
//       <div id='blue' className='bg-blue-500 h-20 w-20'></div>
//       <div id='red' className='bg-destructive h-20 w-20'></div>
//     </div>
//   );
// };

// export default GsapTutorial;
