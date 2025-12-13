'use client';

import { TestimonialCard } from './testimonial_card';
import { testimonials } from './testimonial_data';

export function TestimonialsGrid() {
  return (
    <div className='flex justify-center flex-col lg:mt-[100px] lg:pb-10 items-center w-full'> 
      <h1>Testimonials - Meet Our Experts</h1>
    <div className="flex w-full justify-center mt-30 bg-contain bg-center px-4 py-16 pt-15 lg:h-[1500px] lg:bg-[url('/Testimonial_bg.png')]">
      <div
        className="
          flex flex-col gap-4
          lg:w-full 
          md:grid [w-334px]
          px-[27px] md:px-0
          max-w-6xl mx-auto
        "
        style={{
          gridTemplateColumns: 'repeat(3, 1fr)',
          gridTemplateRows: 'repeat(10, 1fr)',
          gridTemplateAreas: `
            'box-1 box-2 box-3'
            'box-1 box-2 box-3'
            'box-4 box-2 box-6'
            'box-4 box-5 box-6'
            'box-4 box-5 box-6'
            'box-7 box-5 box-9'
            'box-7 box-5 box-9'
            'box-7 box-8 box-9'
            'box-10 box-8 box-12'
            'box-10 box-8 box-12'
          `,
        }}
      >
        {testimonials.map((item) =>
          item.name && item.text && item.image ? (
            <TestimonialCard
              key={item.id}
              name={item.name}
              text={item.text}
              image={item.image}
              bio={item.bio}
              gridArea={item.gridArea}
            />
          ) : (
            <div key={item.id} className="hidden md:block" style={{ gridArea: item.gridArea }} />
          )
        )}
      </div>
    </div>
    </div>
  );
}

// 'use client'
// import React, { useEffect, useRef, useState } from 'react';
// import { gsap } from 'gsap';

// const testimonials = [
//   { id: 1, name: null, text: null, image: null, gridArea: 'box-1', height: 200 },
//   { id: 2, name: 'Sarah Clarke', text: 'I cannot recommend the team highly enough. They took the time to understand our business and delivered a solution that exceeded our expectations. The attention to detail and proactive communication made the entire process seamless and frustration-free.', image: '👩‍💼', gridArea: 'box-2', height: 400 },
//   { id: 3, name: null, text: null, image: null, gridArea: 'box-3', height: 200 },
//   { id: 4, name: 'Laura Martinez', text: 'The team was incredibly professional and their service was just excellent. I loved all the tools and features they provided. The whole team worked tirelessly to ensure our project was delivered on time and within budget. I will definitely use their services again in the future.', image: '👩', gridArea: 'box-4', height: 400 },
//   { id: 5, name: 'Chad Lishe', text: 'What an amazing transformation for our business! The results speak for themselves. Our online presence has grown exponentially, and we\'ve seen a significant increase in customer engagement. The team\'s creativity, responsiveness, and expertise made this project an absolute success. The tools built were exactly what I needed. I couldn\'t be happier with the outcome!', image: '👨‍💻', gridArea: 'box-5', height: 600 },
//   { id: 6, name: 'Ruth Adewale', text: 'Absolutely thrilled with the results! The team exceeded all my expectations and delivered exceptional quality work. Their expertise and dedication made all the difference. I highly recommend their services to anyone seeking top-notch results.', image: '👩‍🦱', gridArea: 'box-6', height: 400 },
//   { id: 7, name: 'Blake Johnson', text: 'Working with this company was a game-changer for our business. Not only did they deliver an outstanding product, but their customer service was top-notch throughout the entire process. They truly care about their clients and go above and beyond to ensure satisfaction.', image: '🧑', gridArea: 'box-7', height: 400 },
//   { id: 8, name: 'Ibrahim Musa', text: 'Quality, innovation, and expertise—the perfect combination! The team showed deep understanding of our challenges and delivered a solution that was both creative and practical. Their support doesn\'t end at delivery; they continued to help us even after launch.', image: '👨', gridArea: 'box-8', height: 400 },
//   { id: 9, name: 'David Nowak', text: 'What a great work made us a lot more creative in our approach. From inception to launch, their dedication never wavered. The innovative solutions they brought to the table exceeded all expectations, and the results speak for themselves.', image: '👨‍🔧', gridArea: 'box-9', height: 400 },
//   { id: 10, name: null, text: null, image: null, gridArea: 'box-10', height: 200 },
//   { id: 11, name: null, text: null, image: null, gridArea: 'box-11', height: 400 },
//   { id: 12, name: null, text: null, image: null, gridArea: 'box-12', height: 200 }
// ];

// const defaultGridTemplateAreas = `
//   "box-1 box-2 box-3"
//   "box-1 box-2 box-3"
//   "box-4 box-2 box-6"
//   "box-4 box-5 box-6"
//   "box-4 box-5 box-6"
//   "box-7 box-5 box-9"
//   "box-7 box-5 box-9"
//   "box-7 box-8 box-9"
//   "box-10 box-8 box-12"
//   "box-10 box-8 box-12"
// `;

// const TestimonialsGrid = () => {
//   const [expandedBox, setExpandedBox] = useState(null);
//   const [isMobile, setIsMobile] = useState(false);
//   const [gridAreas, setGridAreas] = useState(defaultGridTemplateAreas);
//   const gridRef = useRef(null);
//   const boxRefs = useRef({});

//   useEffect(() => {
//     const checkMobile = () => {
//       setIsMobile(window.innerWidth < 768);
//     };
//     checkMobile();
//     window.addEventListener('resize', checkMobile);
//     return () => window.removeEventListener('resize', checkMobile);
//   }, []);

//   const getColumnForBox = (boxId) => {
//     const boxName = `box-${boxId}`;
//     const rows = defaultGridTemplateAreas.trim().split('\n').map(r => r.trim().replace(/"/g, ''));
    
//     for (let row of rows) {
//       const columns = row.split(/\s+/);
//       if (columns[0] === boxName) return 0;
//       if (columns[1] === boxName) return 1;
//       if (columns[2] === boxName) return 2;
//     }
//     return -1;
//   };

//   const getBoxesInColumn = (column) => {
//     const rows = defaultGridTemplateAreas.trim().split('\n').map(r => r.trim().replace(/"/g, ''));
//     const boxesInCol = new Set();
    
//     rows.forEach(row => {
//       const columns = row.split(/\s+/);
//       if (columns[column]) {
//         boxesInCol.add(columns[column]);
//       }
//     });
    
//     return Array.from(boxesInCol).map(name => parseInt(name.split('-')[1]));
//   };

//   const calculateNewGridAreas = (clickedBoxId, column) => {
//     if (clickedBoxId === 5) return defaultGridTemplateAreas;
    
//     const rows = defaultGridTemplateAreas.trim().split('\n').map(r => r.trim().replace(/"/g, ''));
//     const newRows = rows.map(row => row.split(/\s+/));
    
//     const boxesInColumn = getBoxesInColumn(column);
//     const clickedBoxIndex = boxesInColumn.indexOf(clickedBoxId);
//     const above = clickedBoxIndex > 0 ? boxesInColumn[clickedBoxIndex - 1] : null;
//     const below = clickedBoxIndex < boxesInColumn.length - 1 ? boxesInColumn[clickedBoxIndex + 1] : null;
    
//     // Count current rows for each box in the column
//     const boxRowCounts = {};
//     boxesInColumn.forEach(boxId => {
//       boxRowCounts[boxId] = 0;
//     });
    
//     newRows.forEach(row => {
//       const boxName = row[column];
//       const boxId = parseInt(boxName.split('-')[1]);
//       if (boxesInColumn.includes(boxId)) {
//         boxRowCounts[boxId]++;
//       }
//     });
    
//     // Calculate new row distribution
//     const newRowCounts = {};
//     boxesInColumn.forEach(boxId => {
//       if (boxId === clickedBoxId) {
//         newRowCounts[boxId] = 6; // 600px / 100px
//       } else if (boxId === above || boxId === below) {
//         newRowCounts[boxId] = 2; // 200px / 100px
//       } else {
//         newRowCounts[boxId] = boxRowCounts[boxId]; // Keep original
//       }
//     });
    
//     // Rebuild the column
//     let currentRow = 0;
//     const columnBoxOrder = [];
    
//     // Get the order of boxes as they appear
//     for (let i = 0; i < newRows.length; i++) {
//       const boxName = newRows[i][column];
//       const boxId = parseInt(boxName.split('-')[1]);
//       if (columnBoxOrder.length === 0 || columnBoxOrder[columnBoxOrder.length - 1] !== boxId) {
//         columnBoxOrder.push(boxId);
//       }
//     }
    
//     // Apply new row counts
//     columnBoxOrder.forEach(boxId => {
//       const rowCount = newRowCounts[boxId];
//       for (let i = 0; i < rowCount && currentRow < 10; i++) {
//         newRows[currentRow][column] = `box-${boxId}`;
//         currentRow++;
//       }
//     });
    
//     // Convert back to string format
//     return '\n  ' + newRows.map(row => `"${row.join(' ')}"`).join('\n  ') + '\n';
//   };

//   const handleBoxClick = (boxId) => {
//     const transparentBoxes = [1, 3, 10, 12];
//     if (transparentBoxes.includes(boxId) || boxId === 5) return;
    
//     if (isMobile) {
//       // Mobile behavior
//       if (expandedBox === boxId) {
//         gsap.to(boxRefs.current[boxId], {
//           height: testimonials.find(t => t.id === boxId).height,
//           duration: 0.5,
//           ease: 'power2.inOut'
//         });
//         setExpandedBox(null);
//       } else {
//         if (expandedBox) {
//           gsap.to(boxRefs.current[expandedBox], {
//             height: testimonials.find(t => t.id === expandedBox).height,
//             duration: 0.5,
//             ease: 'power2.inOut'
//           });
//         }
//         gsap.to(boxRefs.current[boxId], {
//           height: 600,
//           duration: 0.5,
//           ease: 'power2.inOut'
//         });
//         setExpandedBox(boxId);
//       }
//     } else {
//       // Desktop behavior
//       const column = getColumnForBox(boxId);
//       if (column === -1) return;
      
//       if (expandedBox === boxId) {
//         // Collapse back to default
//         setGridAreas(defaultGridTemplateAreas);
        
//         testimonials.forEach(t => {
//           if (boxRefs.current[t.id]) {
//             gsap.to(boxRefs.current[t.id], {
//               height: t.height,
//               duration: 0.5,
//               ease: 'power2.inOut'
//             });
//           }
//         });
        
//         setExpandedBox(null);
//       } else {
//         // First collapse previous if exists
//         if (expandedBox) {
//           setGridAreas(defaultGridTemplateAreas);
          
//           testimonials.forEach(t => {
//             if (boxRefs.current[t.id]) {
//               gsap.to(boxRefs.current[t.id], {
//                 height: t.height,
//                 duration: 0.3,
//                 ease: 'power2.inOut'
//               });
//             }
//           });
          
//           // Then expand new box after a short delay
//           setTimeout(() => {
//             expandBox(boxId, column);
//           }, 300);
//         } else {
//           expandBox(boxId, column);
//         }
        
//         setExpandedBox(boxId);
//       }
//     }
//   };
  
//   const expandBox = (boxId, column) => {
//     const newAreas = calculateNewGridAreas(boxId, column);
//     setGridAreas(newAreas);
    
//     const boxesInColumn = getBoxesInColumn(column);
//     const clickedBoxIndex = boxesInColumn.indexOf(boxId);
//     const above = clickedBoxIndex > 0 ? boxesInColumn[clickedBoxIndex - 1] : null;
//     const below = clickedBoxIndex < boxesInColumn.length - 1 ? boxesInColumn[clickedBoxIndex + 1] : null;
    
//     boxesInColumn.forEach(id => {
//       if (boxRefs.current[id]) {
//         let newHeight;
//         if (id === boxId) {
//           newHeight = 600;
//         } else if (id === above || id === below) {
//           newHeight = 200;
//         } else {
//           newHeight = testimonials.find(t => t.id === id).height;
//         }
        
//         gsap.to(boxRefs.current[id], {
//           height: newHeight,
//           duration: 0.5,
//           ease: 'power2.inOut'
//         });
//       }
//     });
//   };

//   return (
//     <div className="w-full min-h-screen bg-gray-50 p-4 md:p-8">
//       <div className="max-w-7xl mx-auto">
//         <h2 className="text-3xl md:text-4xl font-bold text-center mb-2">Testimonials</h2>
//         <p className="text-center text-gray-600 mb-8">What Our Experts Say</p>
        
//         <div
//           ref={gridRef}
//           className={isMobile ? "flex flex-col gap-4" : "grid gap-4"}
//           style={!isMobile ? {
//             gridTemplateColumns: 'repeat(3, 1fr)',
//             gridTemplateRows: 'repeat(10, 100px)',
//             gridTemplateAreas: gridAreas
//           } : {}}
//         >
//           {testimonials.map((item) => {
//             const isTransparent = [1, 3, 10, 12].includes(item.id);
//             const isClickable = !isTransparent && item.id !== 5;
            
//             return (
//               <div
//                 key={item.id}
//                 ref={el => boxRefs.current[item.id] = el}
//                 onClick={() => isClickable && handleBoxClick(item.id)}
//                 className={`rounded-2xl transition-all ${
//                   isTransparent ? 'bg-transparent' : 'bg-gradient-to-br from-purple-400 to-purple-600'
//                 } ${isClickable ? 'cursor-pointer hover:scale-[1.02]' : ''}`}
//                 style={{
//                   gridArea: isMobile ? 'auto' : item.gridArea,
//                   height: isMobile ? (item.name ? 'auto' : item.height) : item.height,
//                   minHeight: isMobile && !item.name ? item.height : undefined
//                 }}
//               >
//                 {item.name && (
//                   <div className="p-6 h-full flex flex-col overflow-hidden">
//                     <div className="text-4xl mb-3">{item.image}</div>
//                     <h3 className="text-white font-semibold text-lg mb-2">{item.name}</h3>
//                     <p className="text-white/90 text-sm leading-relaxed overflow-y-auto">
//                       {item.text}
//                     </p>
//                   </div>
//                 )}
//               </div>
//             );
//           })}
//         </div>
//       </div>
//     </div>
//   );
// };

// export default TestimonialsGrid;