# Subjective Quality Study for Face Image Compression (SFC)
## Project Overview
This ZIP file contains source files, survey responses and analysis scripts used for developing the Image Quality Survey
and term paper “Subjective Quality Study for Face Image Compression” in the course IMT4126 Biometrics

The project is based on a web based survey that allows participants to evaluate compressed face images in relation to its original versions based on their perceived cisual quality.

## Folder Structure

### /templates

Contains the HTML files used in the web application.

- index.html  
	Main survey interface

- privacy.html 
	Privacy policy page describing data collection, GDPR information, and participant rights.
  
### /static

Contains frontend files and dataset used by the survey.

- /images 
	Dataset images used in the survey.

- app.js
	JavaScript implementation for survey flow, interaction handling, and response submission by participants.

- styles.css 
	Styling for the user interface. 
  
  
  
### /analysis
Contains python and excel files used for statistical analysis of the participants responses

- final_scores.xlsx  
	Distribution of perceived image quality scores

- normalized_scores.xlsx  
	Min-max normalized of participant scores

- Meanscore.py 
	Python script to calculate mean scores and standard deviations for each compression method

 - normalized_scores.py 
	Python script used to perform min–max normalization for the participants responses, organize normalized scores based on the compression method and generate normalized_scores.xlsx for further analysis

- finalscores.py
	Python script used to read raw responses, organize scores based on compression methdo and generate final_scores.xlsx for further analysis
	
## Python Files

- server.py
	Flask backend server managing functionality, API handling and data storage
	
## Other Files

- requirements.txt 
	Contains python libraries, flask and supabase packages

- Procfile
	Deployment configuration file.

- .gitignore and .gitattributes 
	Git configuration files for repository management and handling file formatting across systems.
	
## How to run the survey locally
Install required dependencies through command prompt:
pip install -r requirements.txt

Start the Flask server:
cd C:\dscqs-survey
venv\Scripts\activate
python server.py
